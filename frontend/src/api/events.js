import api from "./client";

function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export async function listEvents(params = {}, signal) {
  const { data } = await api.get("/api/events", {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function searchEvents(filters = {}, signal) {
  const { data } = await api.get("/api/events/search", {
    params: cleanParams(filters),
    signal,
  });
  return data;
}

export async function listAdminEvents(params = {}, signal) {
  const { data } = await api.get("/api/events/admin", {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function getEvent(eventId, signal) {
  const { data } = await api.get(`/api/events/${eventId}`, { signal });
  return data;
}

export async function createEvent(payload) {
  const { data } = await api.post("/api/events", payload);
  return data;
}

export async function updateEvent(eventId, payload) {
  const { data } = await api.put(`/api/events/${eventId}`, payload);
  return data;
}

export async function deleteEvent(eventId) {
  await api.delete(`/api/events/${eventId}`);
}

export async function addSeats(eventId, seats) {
  const { data } = await api.post(`/api/events/${eventId}/add-seats`, { seats });
  return data;
}
