const API_URL = "http://127.0.0.1:8000";

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `Erro HTTP ${response.status}`);
  }

  // DELETE geralmente retorna 204 No Content (sem corpo JSON)
  if (response.status === 204) {
    return null;
  }

  return response.json();
}

// --- ROTAS DE INCIDENTES ---

export function listarIncidentes() {
  return request("/incidents");
}

export function criarIncidente({ title, description, severity }) {
  return request("/incidents", {
    method: "POST",
    body: JSON.stringify({ title, description, severity }),
  });
}

export function analisarIncidente(incidentId) {
  return request(`/incidents/${incidentId}/analyze`, {
    method: "POST",
  });
}

export function atualizarStatusIncidente(incidentId, status) {
  return request(`/incidents/${incidentId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function deletarIncidente(incidentId) {
  return request(`/incidents/${incidentId}`, {
    method: "DELETE",
  });
}

// --- ROTAS DE PLAYBOOKS ---

export function listarPlaybooks() {
  return request("/playbooks");
}

export function criarPlaybook({ title, category, steps }) {
  return request("/playbooks", {
    method: "POST",
    body: JSON.stringify({ title, category, steps }),
  });
}