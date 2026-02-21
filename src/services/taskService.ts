const API_URL = "http://localhost:5000/api";

export interface PersonalTask {
  iIdTask: number;
  iIdTaskType: number;
  sDescription: string;
  iIdStatus: number;       
  iIdUserRaisedTask: number;
  dTaskStartDate: string | null;
  dTaskCompletionDate: string | null;
  bActive: boolean;
  dDateUserCreate: string;
  iIdUserCreate: number; 
  iIdBranch: number | null;
  iIdDepartment: number | null;
}

export interface CreateTaskPayload {
  sDescription: string;
  iIdTaskType: number;
  iIdStatus: number;
  dTaskStartDate: string;
}

// Interfaz para actualizar (Basada en tu Postman)
export interface UpdateTaskPayload {
  sDescription: string;
  iIdStatus: number;
  dTaskCompletionDate: string | null;
  bActive: boolean;
}

export const getPersonalTasks = async (): Promise<PersonalTask[]> => {
  const token = localStorage.getItem('token');
  if (!token) return [];

  try {
    const response = await fetch(`${API_URL}/tasks/personal`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
    });

    if (!response.ok) throw new Error("Error al obtener tareas");
    return await response.json();
  } catch (error) {
    console.error(error);
    return [];
  }
};

export const createPersonalTask = async (task: CreateTaskPayload): Promise<boolean> => {
  const token = localStorage.getItem('token');
  if (!token) return false;

  try {
    const response = await fetch(`${API_URL}/tasks/personal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(task)
    });

    if (!response.ok) throw new Error("Error al crear tarea");
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
};

// --- FUNCIÓN CORREGIDA PARA ACTUALIZAR ---
export const updatePersonalTask = async (id: number, payload: UpdateTaskPayload): Promise<boolean> => {
  const token = localStorage.getItem('token');
  if (!token) return false;

  try {
    // URL CORREGIDA: /api/tasks/personal/{id}
    const response = await fetch(`${API_URL}/tasks/personal/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
        console.error("Error backend:", await response.text());
        throw new Error("Error al actualizar tarea");
    }
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
};

// --- NUEVA FUNCIÓN PARA ELIMINAR ---
export const deletePersonalTask = async (id: number): Promise<boolean> => {
  const token = localStorage.getItem('token');
  if (!token) return false;

  try {
    const response = await fetch(`${API_URL}/tasks/personal/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
    });

    if (!response.ok) throw new Error("Error al eliminar tarea");
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
};


export const createAssignedTask = async (payload: any) => {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch("http://localhost:5000/api/tasks/assigned", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });
        // IMPORTANTE: Retornar el JSON en lugar de solo "true"
        if (response.ok) return await response.json(); 
        return null;
    } catch (error) {
        console.error("Error asignando tarea:", error);
        return null;
    }
};

// HAZ LO MISMO PARA createPersonalTask