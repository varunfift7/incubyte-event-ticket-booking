import api from "./client";

export async function bookTickets(eventId, tickets) {
  const { data } = await api.post(`/api/events/${eventId}/book`, { tickets });
  return data;
}

export async function getMyBookings(signal) {
  const { data } = await api.get("/api/bookings/me", { signal });
  return data;
}

export async function cancelBooking(bookingId) {
  const { data } = await api.post(`/api/bookings/${bookingId}/cancel`);
  return data;
}
