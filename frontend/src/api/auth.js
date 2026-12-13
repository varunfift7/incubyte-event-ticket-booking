import api from "./client";

export async function registerAccount({ fullName, email, password }) {
  const { data } = await api.post("/api/auth/register", {
    full_name: fullName,
    email,
    password,
  });
  return data;
}

export async function loginAccount({ email, password }) {
  const { data } = await api.post("/api/auth/login", { email, password });
  return data;
}

export async function getCurrentUser() {
  const { data } = await api.get("/api/auth/me");
  return data;
}
