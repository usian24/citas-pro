const express = require('express');
const webpush = require('web-push');
const supabase = require('../db');
const { verifyToken, optionalAuth, canAccessBusiness, isBusinessOwnerOrAdmin } = require('../middlewares/auth');
const { ensureShortImageUrl, ensureImageField } = require('../utils/imageStorage');

const router = express.Router();

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    'mailto:soporte@citasproonline.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
} else {
  console.warn("VAPID Keys not provided, webpush disabled");
}

// ── Helper: enviar push a un worker ──
async function enviarPushWorker(supabase, worker_id, title, body) {
  try {
    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('subscription')
      .eq('worker_id', worker_id);

    if (!subs || subs.length === 0) return;

    var payload = JSON.stringify({ title, body });
    for (var sub of subs) {
      try {
        await webpush.sendNotification(sub.subscription, payload);
      } catch (e) {
        if (e.statusCode === 410) {
              // La suscripción expiró o fue revocada por el usuario
          await supabase.from('push_subscriptions').delete().eq('worker_id', worker_id);
            } else {
              console.error(`Error enviando notificación Push (Status ${e.statusCode}):`, e.message);
        }
      }
    }
  } catch (e) {
        console.error('Error obteniendo suscripciones push:', e.message);
  }
}

// ═══════════════════════════════════════
// GET — Cargar notificaciones de un worker (Autenticado)
// ═══════════════════════════════════════
router.get('/sync', verifyToken, async (req, res) => {
  const worker_id = req.query.worker_id;
  if (!worker_id) return res.status(400).json({ error: 'worker_id requerido' });

  try {
    const isSelfWorker = req.user.role === 'worker' && String(req.user.workerId) === String(worker_id);
    if (!isSelfWorker && req.user.role !== 'super_admin') {
      if (req.user.role === 'business') {
        const { data: wRow } = await supabase.from('workers').select('business_id').eq('id', worker_id).single();
        if (!wRow || String(wRow.business_id) !== String(req.user.bizId)) {
          return res.status(403).json({ error: 'Sin permisos para leer notificaciones de este trabajador' });
        }
      } else {
        return res.status(403).json({ error: 'Sin permisos' });
      }
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('worker_id', worker_id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data || []);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

// ═══════════════════════════════════════
// POST — Manejar sincronización general
// ═══════════════════════════════════════
router.post('/sync', optionalAuth, async (req, res) => {
  try {
    const { type } = req.body || {};
    if (!type) {
      return res.status(400).json({ success: false, error: 'Falta el campo "type"' });
    }

    // Tipos estrictamente privados: exigen JWT y pertenencia al negocio/trabajador
    const privateTypes = ['notification', 'clear_notifications', 'delete_notification', 'delete_appointments_bulk', 'services', 'delete_service', 'product'];
    if (privateTypes.includes(type)) {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Sesión requerida', code: 'AUTH_REQUIRED' });
      }
      if (req.body.business_id && !canAccessBusiness(req.user, req.body.business_id)) {
        return res.status(403).json({ success: false, error: 'Acceso denegado a este negocio' });
      }
      if (type === 'clear_notifications' && req.user.role === 'worker' && String(req.user.workerId) !== String(req.body.worker_id)) {
        return res.status(403).json({ success: false, error: 'Sin permisos' });
      }
    }

    // ═══════════════════════════════════════
    // NOTIFICATION — type: "notification"
    // ═══════════════════════════════════════
    if (type === 'notification') {
      const { worker_id, business_id, msg, detail } = req.body;
      const notifType = req.body.type_notif || req.body.notif_type || 'new_booking';

      if (!worker_id || !business_id) {
        return res.status(400).json({ success: false, error: 'Faltan worker_id o business_id' });
      }

      // 🛡️ ESCUDO ANTI-DUPLICADOS: El backend ya crea estas notificaciones automáticamente.
      // Si un frontend desactualizado (caché) intenta crearlas, las ignoramos silenciosamente.
      if (notifType === 'new_booking' || notifType === 'booking_modify' || notifType === 'booking_cancel') {
        return res.status(200).json({ success: true, ignored: true });
      }

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      try {
        await supabase
          .from('notifications')
          .delete()
          .lt('created_at', sevenDaysAgo.toISOString());
      } catch (e) {
        console.error('Info: Error no crítico limpiando notificaciones:', e.message);
      }

      const { error } = await supabase
        .from('notifications')
        .insert({
          worker_id: worker_id,
          business_id: business_id,
          type: notifType,
          msg: msg || '',
          detail: detail || '',
          read: false
        });

      if (error) return res.status(500).json({ success: false, error: error.message });
      return res.status(200).json({ success: true });
    }

    // ═══════════════════════════════════════
    // LIMPIAR TODAS LAS NOTIFICACIONES
    // ═══════════════════════════════════════
    if (type === 'clear_notifications') {
      const { worker_id } = req.body;
      if (!worker_id) {
        return res.status(400).json({ success: false, error: 'Falta worker_id' });
      }
      const { error } = await supabase.from('notifications').delete().eq('worker_id', worker_id);
      if (error) return res.status(500).json({ success: false, error: error.message });
      return res.status(200).json({ success: true });
    }

    // ═══════════════════════════════════════
    // ELIMINAR NOTIFICACIÓN INDIVIDUAL
    // ═══════════════════════════════════════
    if (type === 'delete_notification') {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, error: 'Falta el ID' });
      }
      const { error } = await supabase.from('notifications').delete().eq('id', id);
      if (error) return res.status(500).json({ success: false, error: error.message });
      return res.status(200).json({ success: true });
    }

    // ═══════════════════════════════════════
    // DELETE APPOINTMENTS BULK (BORRADO DEFINITIVO)
    // ═══════════════════════════════════════
    if (type === 'delete_appointments_bulk') {
      const { business_id, ids } = req.body;
      if (!business_id || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, error: 'Datos incompletos' });
      }

      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('business_id', business_id)
        .in('id', ids);

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }
      return res.status(200).json({ success: true, deleted: ids.length });
    }

    // ═══════════════════════════════════════
    // APPOINTMENTS — type: "appointments"
    // ═══════════════════════════════════════
    if (type === 'appointments') {
      const { business_id, appointments } = req.body;
      if (!business_id || !Array.isArray(appointments)) {
        return res.status(400).json({ success: false, error: 'Datos incompletos' });
      }

      const isStaff = canAccessBusiness(req.user, business_id);
      if (!isStaff && appointments.length > 2) {
        return res.status(401).json({ success: false, error: 'Sesión requerida para sincronización masiva', code: 'AUTH_REQUIRED' });
      }

      var apptErrors = [];

      for (const appt of appointments) {
        if (appt.status === 'cancelled' && appt.token) {
          const { error } = await supabase
            .from('appointments')
            .update({ status: 'cancelled' })
            .eq('token', appt.token)
            .eq('business_id', business_id);

          if (error) {
            apptErrors.push({ id: appt.id, msg: error.message });
          }
          continue;
        }

        const { data: enSupabase } = await supabase
          .from('appointments')
          .select('status, token')
          .eq('id', String(appt.id))
          .single();

        // Visitante público: no puede modificar citas ajenas ni marcar citas como completadas
        if (!isStaff) {
          if (appt.status === 'completed') {
            return res.status(403).json({ success: false, error: 'Sin permisos para completar citas' });
          }
          if (enSupabase && (!appt.token || String(enSupabase.token || '') !== String(appt.token))) {
            return res.status(403).json({ success: false, error: 'Sin permisos para modificar esta cita' });
          }
        }

        if (enSupabase && enSupabase.status === 'cancelled') {
          continue;
        }

        if (appt.status === 'rescheduled' && appt.token) {
          await supabase
            .from('appointments')
            .delete()
            .eq('token', appt.token)
            .eq('business_id', business_id)
            .neq('id', String(appt.id));
        }

        const esNueva = !enSupabase && appt.status === 'confirmed';
        const esReagendada = appt.status === 'rescheduled' && !!enSupabase;

        const normalizedWorkerId = (appt.worker_id && String(appt.worker_id).trim() && String(appt.worker_id).trim() !== '__GENERAL__')
          ? String(appt.worker_id).trim()
          : null;

        // 🛡️ PREVENCIÓN DE DOBLE RESERVA (RACE CONDITION)
        if (appt.status !== 'cancelled') {
          if (normalizedWorkerId) {
            const { data: conflict } = await supabase
              .from('appointments')
              .select('id')
              .eq('business_id', business_id)
              .eq('worker_id', normalizedWorkerId)
              .eq('date', appt.date)
              .eq('time', appt.time)
              .neq('status', 'cancelled')
              .neq('id', String(appt.id))
              .limit(1);

            if (conflict && conflict.length > 0) {
              apptErrors.push({ id: appt.id, msg: 'El horario de las ' + appt.time + ' acaba de ser ocupado por otra persona. Por favor elige otro.' });
              continue; // Saltamos esta cita para no crear un duplicado
            }
          } else {
            // Servicio General: permitir mientras exista al menos un trabajador activo libre
            const [workersRes, sameSlotRes] = await Promise.all([
              supabase.from('workers').select('id').eq('business_id', business_id),
              supabase.from('appointments')
                .select('id')
                .eq('business_id', business_id)
                .eq('date', appt.date)
                .eq('time', appt.time)
                .neq('status', 'cancelled')
                .neq('id', String(appt.id))
            ]);
            const capacity = Math.max(1, (workersRes.data || []).length);
            const occupied = (sameSlotRes.data || []).length;
            if (occupied >= capacity) {
              apptErrors.push({ id: appt.id, msg: 'El horario de las ' + appt.time + ' ya no tiene profesionales disponibles. Por favor elige otro.' });
              continue;
            }
          }
        }

        const { error } = await supabase.from('appointments').upsert({
          id: String(appt.id),
          business_id: business_id,
          worker_id: normalizedWorkerId,
          client_id: appt.client_id || '',
          client_name: appt.client_name || '',
          client_phone: appt.client_phone || '',
          client_email: appt.client_email || appt.email || '',
          notes: appt.notes || '',
          token: appt.token || '',
          service_name: appt.service_name || '',
          service_price: parseFloat(appt.service_price) || 0,
          date: appt.date || '',
          time: appt.time || '',
          status: appt.status || 'confirmed'
        }).select();

        if (error) {
          apptErrors.push({ id: appt.id, msg: error.message, hint: error.hint || '', code: error.code || '' });
          continue;
        }

        if (normalizedWorkerId) {
          if (esNueva) {
            await enviarPushWorker(
              supabase,
              normalizedWorkerId,
              'Nueva cita',
              (appt.client_name || 'Cliente') + ' · ' + (appt.service_name || '') + ' · ' + (appt.date || '') + ' a las ' + (appt.time || '')
            );
            await supabase.from('notifications').insert({
              worker_id: normalizedWorkerId,
              business_id: business_id,
              type: 'new_booking',
              msg: 'Nueva cita: ' + (appt.client_name || 'Cliente'),
              detail: (appt.service_name || '') + ' · ' + (appt.date || '') + ' a las ' + (appt.time || ''),
              read: false
            });
          } else if (esReagendada) {
            await enviarPushWorker(
              supabase,
              normalizedWorkerId,
              'Cita reagendada',
              (appt.client_name || 'Cliente') + ' cambió a ' + (appt.date || '') + ' a las ' + (appt.time || '')
            );
            await supabase.from('notifications').insert({
              worker_id: normalizedWorkerId,
              business_id: business_id,
              type: 'booking_modify',
              msg: 'Cita reagendada: ' + (appt.client_name || 'Cliente'),
              detail: (appt.service_name || '') + ' · ' + (appt.date || '') + ' a las ' + (appt.time || ''),
              read: false
            });
          }
        }
      }

      if (apptErrors.length > 0) {
        return res.status(400).json({ success: false, errors: apptErrors });
      }

      return res.status(200).json({ success: true, synced: appointments.length });
    }

    // ═══════════════════════════════════════
    // SERVICES — type: "services" (Solo propietario del negocio o super_admin)
    // ═══════════════════════════════════════
    if (type === 'services') {
      const { business_id, worker_id, services } = req.body;

      if (!business_id || !Array.isArray(services)) {
        return res.status(400).json({ success: false, error: 'Datos incompletos' });
      }
      if (!isBusinessOwnerOrAdmin(req.user, business_id)) {
        return res.status(403).json({ success: false, error: 'Solo el propietario del negocio puede crear o editar servicios' });
      }

      for (const svc of services) {
        const finalWorkerId = svc.worker_id || worker_id || '';

        const { error } = await supabase.from('services').upsert({
          id: String(svc.id),
          business_id: business_id,
          worker_id: finalWorkerId,
          name: svc.name || '',
          description: svc.description || '',
          price: parseFloat(svc.price) || 0,
          duration: parseInt(svc.duration) || 30,
          color: svc.color || '',
          image: await ensureShortImageUrl(svc.image),
          active: svc.active !== false,
          points: svc.points != null ? parseInt(svc.points, 10) : 10
        });

        if (error) {
          return res.status(400).json({ success: false, error: error.message });
        }
      }

      return res.status(200).json({ success: true, synced: services.length });
    }

    // ═══════════════════════════════════════
    // DELETE SERVICE — type: "delete_service" (Solo propietario del negocio o super_admin)
    // ═══════════════════════════════════════
    if (type === 'delete_service') {
      const { service_id, business_id } = req.body;
      if (!service_id) {
        return res.status(400).json({ success: false, error: 'Falta service_id' });
      }

      let targetBizId = String(business_id || '').trim();
      if (!targetBizId) {
        const { data: svcRow } = await supabase
          .from('services')
          .select('business_id')
          .eq('id', String(service_id))
          .single();
        if (!svcRow) {
          return res.status(404).json({ success: false, error: 'Servicio no encontrado' });
        }
        targetBizId = svcRow.business_id;
      }

      if (!isBusinessOwnerOrAdmin(req.user, targetBizId)) {
        return res.status(403).json({ success: false, error: 'Solo el propietario del negocio puede eliminar servicios' });
      }

      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', String(service_id))
        .eq('business_id', targetBizId);

      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      return res.status(200).json({ success: true });
    }

    // ═══════════════════════════════════════
    // CLIENT — type: "client"
    // ═══════════════════════════════════════
    if (type === 'client') {
      const data = req.body;
      if (!data.business_id) {
        return res.status(400).json({ success: false, error: 'Falta business_id' });
      }

      const payload = {
        id: data.id || ('cl_' + Date.now()),
        business_id: data.business_id,
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || ''
      };

      const { data: existing } = await supabase
        .from('clients')
        .select('id')
        .eq('business_id', data.business_id)
        .eq('phone', data.phone)
        .limit(1);

      if (existing && existing.length > 0) {
        payload.id = existing[0].id;
      }

      const { error } = await supabase.from('clients').upsert(payload);
      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      return res.status(200).json({ success: true, client_id: payload.id });
    }

    // ═══════════════════════════════════════
    // PRODUCT — type: "product"
    // ═══════════════════════════════════════
    if (type === 'product') {
      const data = req.body;
      if (!data.business_id) {
        return res.status(400).json({ success: false, error: 'Falta business_id' });
      }

      const { error } = await supabase.from('products').upsert({
        id: data.id || ('prod_' + Date.now()),
        business_id: data.business_id,
        name: data.name || '',
        description: data.description || '',
        price: parseFloat(data.price) || 0,
        stock: parseInt(data.stock) || 0,
        image: await ensureImageField(data.image),
        category: data.category || '',
        rating: parseFloat(data.rating) || 5.0,
        discount_percent: parseFloat(data.discount_percent) || 0
      });

      if (error) {
        return res.status(400).json({ success: false, error: error.message });
      }

      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ success: false, error: 'Tipo desconocido: ' + type });

  } catch (err) {
    console.error('Server error sync:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ═══════════════════════════════════════
// NOTIFICACIONES FCM (MOBILE APP — Solo autenticados)
// ═══════════════════════════════════════
router.post('/send-notification', verifyToken, async (req, res) => {
  try {
    const { token, title, body, data } = req.body;

    if (!token || !title || !body) {
      return res.status(400).json({ error: 'Faltan campos: token, title, body' });
    }

    if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_PRIVATE_KEY) {
      console.warn("Faltan credenciales de Firebase. Notificación FCM omitida.");
      return res.status(200).json({ success: true, warning: 'Firebase no configurado' });
    }

    const { GoogleAuth } = require('google-auth-library');

    const credentials = {
      type: 'service_account',
      project_id: process.env.FIREBASE_PROJECT_ID,
      private_key_id: 'c5e8d89d4f2c8f398d742faaba852207574c2620',
      private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      token_uri: 'https://oauth2.googleapis.com/token',
    };

    const auth = new GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const client = await auth.getClient();
    const accessToken = await client.getAccessToken();

    const fcmUrl = `https://fcm.googleapis.com/v1/projects/${process.env.FIREBASE_PROJECT_ID}/messages:send`;

    const message = {
      message: {
        token: token,
        notification: { title, body },
        data: data || {},
        android: {
          priority: 'high',
          notification: { sound: 'default', click_action: 'FLUTTER_NOTIFICATION_CLICK' },
        },
      },
    };

    const response = await fetch(fcmUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken.token}`,
      },
      body: JSON.stringify(message),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('FCM error:', result);
      return res.status(500).json({ error: 'Error enviando notificación', detail: result });
    }

    return res.status(200).json({ success: true, result });

  } catch (err) {
    console.error('send-notification error:', err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
