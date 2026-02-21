import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { createPersonalTask, createAssignedTask } from "../services/taskService"; 
import { motion, AnimatePresence } from "framer-motion";

interface ApiUser {
  iIdUser?: number;
  ildUser?: number;
  employeeName: string;
  roleName?: string;
  iIdRol?: number;
  ildRol?: number;
}

// NUEVO: Interfaz para manejar archivos con previsualización
interface FilePreview {
  file: File;
  previewUrl: string;
  isImage: boolean;
}

export const CreateTask = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // --- ESTADOS ---
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [taskType, setTaskType] = useState<'personal' | 'assign'>('personal');
  
  // NUEVO: Estado de archivos actualizado
  const [files, setFiles] = useState<FilePreview[]>([]);
  
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isValid = description.trim().length > 0 && startDate.length > 0 && (taskType === 'personal' || selectedUserId !== "");

  // =========================================================================
  // EFECTO: LÓGICA DE JERARQUÍA RECURSIVA (INTACTA)
  // =========================================================================
  useEffect(() => {
    const fetchSubordinates = async () => {
        try {
            const [usersRes, rolesRes] = await Promise.all([
                fetch("http://localhost:5000/api/general/users"),
                fetch("http://localhost:5000/api/general/roles")
            ]);

            if (usersRes.ok && rolesRes.ok) {
                const usersData: ApiUser[] = await usersRes.json();
                const rolesData = await rolesRes.json();

                const userStr = localStorage.getItem('user');
                let myRoleId = 0;
                
                if (userStr) {
                    try {
                        const userObj = JSON.parse(userStr);
                        myRoleId = parseInt(userObj.ildRol || userObj.iIdRol || '0');
                    } catch (e) {
                        console.error("Error leyendo sesión:", e);
                    }
                }

                if (myRoleId === 0) { setUsers([]); return; }

                const getDescendantRoles = (allRoles: any[], parentId: number): number[] => {
                    let descendants: number[] = [];
                    const findChildren = (id: number) => {
                        const children = allRoles.filter(r => r.iIdParent == id || r.ildParent == id);
                        for (const child of children) {
                            const childId = child.iIdRol || child.ildRol;
                            if (childId && !descendants.includes(childId)) {
                                descendants.push(childId);
                                findChildren(childId); 
                            }
                        }
                    };
                    findChildren(parentId);
                    return descendants;
                };

                const validRoleIds = getDescendantRoles(rolesData, myRoleId);

                const myTeam = usersData.filter((user) => {
                    const userRoleId = user.iIdRol || user.ildRol;
                    if (userRoleId) return validRoleIds.includes(userRoleId);
                    return false;
                });

                setUsers(myTeam);
            }
        } catch (error) {
            console.error("Error:", error);
        }
    };
    fetchSubordinates();
  }, []);

  // =========================================================================
  // NUEVO: MANEJO DE ARCHIVOS Y PREVISUALIZACIONES
  // =========================================================================
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files).map(file => {
          const isImage = file.type.startsWith('image/');
          return {
              file,
              previewUrl: isImage ? URL.createObjectURL(file) : '', // Genera URL temporal para la imagen
              isImage
          };
      });
      setFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => {
        const updated = [...prev];
        // Liberar la memoria del navegador borrando la URL temporal
        if (updated[index].isImage) URL.revokeObjectURL(updated[index].previewUrl);
        updated.splice(index, 1);
        return updated;
    });
  };

  const uploadTaskFiles = async (taskId: number) => {
      const token = localStorage.getItem('token');
      
      for (const item of files) {
          const formData = new FormData();
          formData.append('File', item.file); // 'File' coincide con tu Key de Postman

          try {
              await fetch(`http://localhost:5000/api/task-files/${taskId}`, {
                  method: 'POST',
                  headers: { 'Authorization': `Bearer ${token}` },
                  body: formData // El navegador asigna el Content-Type (multipart/form-data) automáticamente
              });
          } catch (error) {
              console.error(`Error al subir ${item.file.name}:`, error);
          }
      }
  };

  // =========================================================================
  // SUBMIT COMPLETO (TAREA + ARCHIVOS)
  // =========================================================================
  const handleSubmit = async () => {
    setErrorMessage(null);

    if (!description.trim()) { setErrorMessage("La descripción es obligatoria."); return; }
    if (!startDate) { setErrorMessage("Debes seleccionar una fecha de inicio."); return; }
    if (taskType === 'assign' && !selectedUserId) { setErrorMessage("Debes seleccionar a un colaborador."); return; }

    setIsSubmitting(true);

    try {
        let createdTask: any = null;

        if (taskType === 'personal') {
            const payload = { sDescription: description, iIdTaskType: 18, iIdStatus: 1, dTaskStartDate: startDate };
            createdTask = await createPersonalTask(payload);
        } else {
            const payload = { iIdTaskType: 19, sDescription: description, iIdUserTaskAssigned: parseInt(selectedUserId), dTaskStartDate: startDate };
            createdTask = await createAssignedTask(payload);
        }

        // Si la tarea se creó y el servicio devolvió el objeto JSON con el ID
        if (createdTask && (createdTask.iIdTask || createdTask.ildTask)) {
            const newTaskId = createdTask.iIdTask || createdTask.ildTask;
            
            // 2. Subir los archivos enlazados al nuevo ID de la tarea
            if (files.length > 0) {
                await uploadTaskFiles(newTaskId);
            }

            setShowSuccess(true);
            setTimeout(() => { navigate(-1); }, 2000);
        } else if (createdTask === true) {
            // Por si acaso no modificaste el taskService.ts y sigue devolviendo "true"
            setErrorMessage("Tarea creada, pero no se subieron las imágenes (Actualiza taskService para que devuelva el JSON).");
            setIsSubmitting(false);
        } else {
            setErrorMessage("El servidor rechazó la creación de la tarea.");
            setIsSubmitting(false);
        }
    } catch (error) {
        console.error(error);
        setErrorMessage("Ocurrió un error al procesar la solicitud.");
        setIsSubmitting(false);
    }
  };

  // --- VISTA DE ÉXITO ---
  if (showSuccess) {
    return (
        <div className="flex flex-col items-center justify-center h-[70vh]">
            <div className="relative mb-8">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="w-28 h-28 bg-green-500 rounded-full flex items-center justify-center shadow-2xl shadow-green-500/30 relative z-10">
                    <motion.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2 }} className="material-symbols-rounded text-7xl text-white">check</motion.span>
                </motion.div>
                <motion.div initial={{ scale: 0.8, opacity: 0.5 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }} className="absolute inset-0 bg-green-500/30 rounded-full z-0" />
            </div>
            <motion.h2 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="text-4xl font-bold text-slate-900 dark:text-white mb-2">¡Tarea Creada!</motion.h2>
            <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="text-slate-500 dark:text-slate-400">Se ha agendado correctamente en el sistema.</motion.p>
        </div>
    );
  }

  // --- VISTA FORMULARIO ---
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} className="flex flex-col gap-8 w-full max-w-[900px] mx-auto pb-12 font-display text-slate-900 dark:text-white">
      
      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => navigate(-1)} className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors shadow-sm">
                <span className="material-symbols-rounded text-2xl">arrow_back</span>
            </motion.button>
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Nueva Tarea</h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Organiza tu día o asigna actividades a tu equipo</p>
            </div>
        </div>

        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setDescription(""); setStartDate(""); setFiles([]); setErrorMessage(null); setSelectedUserId(""); }} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all text-sm font-bold">
            <span className="material-symbols-rounded text-lg">delete_sweep</span> Limpiar
        </motion.button>
      </div>

      <AnimatePresence>
      {errorMessage && (
          <motion.div initial={{ opacity: 0, height: 0, y: -10 }} animate={{ opacity: 1, height: "auto", y: 0 }} exit={{ opacity: 0, height: 0, y: -10 }} className="bg-red-100 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 p-4 rounded-2xl flex items-center gap-3">
              <span className="material-symbols-rounded">error</span>
              <p className="font-medium text-sm">{errorMessage}</p>
          </motion.div>
      )}
      </AnimatePresence>

      <Card className="flex flex-col shadow-xl bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 p-0 overflow-hidden rounded-[30px]">
         
         <div className="p-8 md:p-10 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-8">
            
            {/* TIPO DE TAREA */}
            <div className="flex flex-col gap-3">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Tipo de Tarea</label>
                <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 w-full md:w-80 relative">
                    <motion.div layout className="absolute top-1.5 bottom-1.5 rounded-xl bg-white dark:bg-slate-700 shadow-sm border border-black/5 dark:border-transparent" initial={false} animate={{ left: taskType === 'personal' ? '6px' : '50%', width: 'calc(50% - 9px)' }} transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                    <button onClick={() => setTaskType('personal')} className={`flex-1 py-2.5 rounded-xl text-sm font-bold z-10 transition-colors relative flex items-center justify-center gap-2 ${taskType === 'personal' ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'}`}>
                        <span className="material-symbols-rounded text-lg">person</span> Personal
                    </button>
                    <button onClick={() => setTaskType('assign')} className={`flex-1 py-2.5 rounded-xl text-sm font-bold z-10 transition-colors relative flex items-center justify-center gap-2 ${taskType === 'assign' ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'}`}>
                        <span className="material-symbols-rounded text-lg">group</span> Asignar
                    </button>
                </div>
            </div>

            {/* DESCRIPCIÓN */}
            <div className="flex flex-col gap-3 group">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-blue-500 transition-colors">Descripción <span className="text-rose-500">*</span></label>
                <div className="relative">
                    <textarea rows={5} value={description} onChange={(e) => { setDescription(e.target.value); setErrorMessage(null); }} placeholder="Escribe aquí el detalle de lo que necesitas realizar..." className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-base text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all resize-none placeholder:text-slate-400 dark:placeholder:text-slate-600" />
                    <div className="absolute bottom-4 right-4 text-[10px] font-bold text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded-md">{description.length}/2000</div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* SELECTOR DINÁMICO */}
                <AnimatePresence>
                    {taskType === 'assign' && (
                        <motion.div initial={{ opacity: 0, height: 0, overflow: 'hidden' }} animate={{ opacity: 1, height: 'auto', overflow: 'visible' }} exit={{ opacity: 0, height: 0, overflow: 'hidden' }} className="col-span-1 md:col-span-2 md:w-1/2 flex flex-col gap-3 group">
                            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-blue-500 transition-colors">
                                Asignar a <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <select value={selectedUserId} onChange={(e) => { setSelectedUserId(e.target.value); setErrorMessage(null); }} className="w-full appearance-none pl-5 pr-10 py-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all cursor-pointer font-medium">
                                    <option value="" disabled>Selecciona un colaborador...</option>
                                    {users.length === 0 ? (
                                        <option value="" disabled>No tienes personal en tu cadena de mando</option>
                                    ) : (
                                        users.map(user => {
                                            const uId = user.iIdUser || user.ildUser;
                                            return <option key={uId} value={uId}>{user.employeeName} - {user.roleName}</option>
                                        })
                                    )}
                                </select>
                                <span className="material-symbols-rounded absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">expand_more</span>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* DEPARTAMENTO Y FECHA */}
                <div className="flex flex-col gap-3 group">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Departamento</label>
                    <div className="relative">
                        <select disabled className="w-full appearance-none pl-5 pr-10 py-3.5 bg-slate-50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed opacity-70 font-medium">
                            <option>Sistemas (Default)</option>
                        </select>
                        <span className="material-symbols-rounded absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg">lock</span>
                    </div>
                </div>

                <div className="flex flex-col gap-3 group">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-blue-500 transition-colors">Fecha de Inicio <span className="text-rose-500">*</span></label>
                    <div className="relative">
                        <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setErrorMessage(null); }} className="w-full pl-5 pr-4 py-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all cursor-pointer font-medium" />
                    </div>
                </div>
            </div>
         </div>

         {/* SECCIÓN 2: ADJUNTOS CON PREVISUALIZACIÓN */}
         <div className="p-8 md:p-10 flex flex-col gap-4 bg-slate-50/50 dark:bg-[#1e293b]"> 
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Adjuntos (Opcional)</label>
            <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileChange} />
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} onClick={() => fileInputRef.current?.click()} className="w-full border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-blue-400 dark:hover:border-blue-500 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all group">
                <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 group-hover:bg-blue-50 dark:group-hover:bg-blue-500/20 group-hover:text-blue-500 transition-all shadow-sm text-slate-400 dark:text-slate-500"><span className="material-symbols-rounded text-3xl">cloud_upload</span></div>
                <p className="text-sm font-bold text-slate-700 dark:text-white group-hover:text-blue-600 transition-colors">Haga clic para cargar o arrastre aquí</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">SVG, PNG, JPG o PDF (MAX. 10MB)</p>
            </motion.div>
            
            {/* RENDERIZADO DE ARCHIVOS Y PREVISUALIZACIÓN */}
            <AnimatePresence>
            {files.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                    {files.map((item, index) => (
                        <motion.div key={index} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }} className="relative flex flex-col bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 rounded-2xl shadow-sm group">
                            
                            {/* Previsualización */}
                            <div className="w-full h-24 mb-2 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                                {item.isImage ? (
                                    <img src={item.previewUrl} alt="preview" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
                                ) : (
                                    <span className="material-symbols-rounded text-4xl text-slate-400">description</span>
                                )}
                            </div>
                            
                            {/* Info de archivo */}
                            <div className="flex flex-col px-1 pb-1">
                                <span className="text-xs font-bold text-slate-700 dark:text-white truncate" title={item.file.name}>{item.file.name}</span>
                                <span className="text-[10px] text-slate-400 font-medium">{(item.file.size / 1024 / 1024).toFixed(2)} MB</span>
                            </div>

                            {/* Botón Eliminar */}
                            <button onClick={(e) => { e.stopPropagation(); removeFile(index); }} className="absolute -top-2 -right-2 w-7 h-7 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-rose-500 hover:bg-rose-500 hover:text-white rounded-full flex items-center justify-center transition-all shadow-md">
                                <span className="material-symbols-rounded text-[16px]">close</span>
                            </button>

                        </motion.div>
                    ))}
                </div>
            )}
            </AnimatePresence>
         </div>

         {/* FOOTER ACCIONES */}
         <div className="p-6 bg-white dark:bg-[#1e293b] border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
             <button onClick={() => navigate(-1)} className="px-6 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-all text-sm">
                Cancelar
             </button>
             <motion.button whileHover={isValid ? { scale: 1.05 } : {}} whileTap={isValid ? { scale: 0.95 } : {}} onClick={handleSubmit} disabled={isSubmitting || !isValid} className={`px-8 py-3 rounded-xl font-bold text-sm shadow-lg flex items-center gap-2 transition-all ${isSubmitting || !isValid ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed shadow-none" : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20"}`}>
                 {isSubmitting ? <><span className="material-symbols-rounded animate-spin text-xl">progress_activity</span><span>Guardando...</span></> : <><span className="material-symbols-rounded text-xl">check</span><span>Crear Tarea</span></>}
             </motion.button>
         </div>

      </Card>
    </motion.div>
  );
};