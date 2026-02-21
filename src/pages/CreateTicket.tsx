import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { createTicket, uploadTicketFile } from "../services/ticketService";
import { getBranches, getDepartments, type Branch, type Department } from "../services/catalogService";
import { motion, AnimatePresence } from "framer-motion";

// Interfaz para manejar el archivo junto con su URL de previsualización temporal
interface FileWithPreview {
    file: File;
    previewUrl: string | null;
    id: string; // Identificador único para el renderizado
}

export const CreateTicket = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados del Formulario
  const [description, setDescription] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | string>(""); 
  const [selectedDept, setSelectedDept] = useState<number | string>("");
  
  // NUEVO: Estado para manejar archivos con sus previsualizaciones
  const [fileData, setFileData] = useState<FileWithPreview[]>([]);

  // Estados de Datos
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [departmentsList, setDepartmentsList] = useState<Department[]>([]);
  
  // Estados de UI
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusText, setStatusText] = useState("Generar Ticket");
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // VALIDACIÓN ESTRICTA: .trim() elimina espacios y saltos de línea al inicio y final.
  // Si solo hay espacios o renglones vacíos, la longitud será 0 y isValid será false.
  const isValid = description.trim().length > 0;

  // 1. CARGAR DATOS
  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const [branchesData, deptsData] = await Promise.all([
            getBranches(),
            getDepartments()
        ]);

        setBranchesList(branchesData || []);
        setDepartmentsList(deptsData || []);

        if (branchesData?.length > 0) setSelectedBranch(branchesData[0].iIdBranch);
        if (deptsData?.length > 0) setSelectedDept(deptsData[0].iIdDepartment);

      } catch (err) {
        console.error("Error cargando catálogos", err);
      } finally {
        setIsLoadingData(false);
      }
    };
    loadCatalogs();
  }, []);

  // NUEVO: Limpieza de memoria de las URLs de previsualización al desmontar
  useEffect(() => {
      return () => {
          fileData.forEach(item => {
              if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          });
      };
  }, [fileData]);

  // NUEVO: Manejo de Archivos con generación de previsualización
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const newFileData: FileWithPreview[] = newFiles.map(file => ({
          file,
          // Generar URL solo si es imagen
          previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
          id: crypto.randomUUID() // ID único simple
      }));
      setFileData(prev => [...prev, ...newFileData]);
    }
  };

  // NUEVO: Eliminar archivo y revocar su URL
  const removeFile = (idToRemove: string) => {
    setFileData(prev => {
        const itemToRemove = prev.find(item => item.id === idToRemove);
        // Liberar memoria de la URL si existe
        if (itemToRemove?.previewUrl) {
            URL.revokeObjectURL(itemToRemove.previewUrl);
        }
        return prev.filter(item => item.id !== idToRemove);
    });
  };

  // Enviar Formulario
  const handleSubmit = async () => {
    setErrorMessage(null);
    
    // DOBLE VALIDACIÓN: Aseguramos que no pase si solo hay espacios/renglones
    if (!description.trim()) { 
        setErrorMessage("La descripción es obligatoria y no puede contener solo espacios vacíos."); 
        return; 
    }

    setIsSubmitting(true);
    setStatusText("Creando ticket...");
    
    try {
        // 1. Crear Ticket (se envía la descripción limpia con trim())
        const payload = {
            sDescription: description.trim(),
            iIdTaskType: 17, 
            iIdStatus: 1,    
            iIdBranch: Number(selectedBranch), 
            iIdDepartment: Number(selectedDept),
            dTaskStartDate: new Date().toISOString()
        };

        const createdTicket = await createTicket(payload);
        
        // 2. Subir Archivos
        if (createdTicket && createdTicket.iIdTask) {
            if (fileData.length > 0) {
                setStatusText(`Subiendo evidencia (0/${fileData.length})...`);
                let uploadedCount = 0;
                
                // Extraemos los archivos reales del estado fileData
                const filesToUpload = fileData.map(data => data.file);

                const uploadPromises = filesToUpload.map(async (file) => {
                    const result = await uploadTicketFile(createdTicket.iIdTask, file);
                    if (result) uploadedCount++;
                    setStatusText(`Subiendo evidencia (${uploadedCount}/${fileData.length})...`);
                    return result;
                });
                await Promise.all(uploadPromises);
            }

            // Éxito
            setShowSuccess(true);
            setTimeout(() => {
                navigate('/dashboard');
            }, 2500);

        } else {
            setErrorMessage("Error: No se pudo crear el ticket en el servidor.");
        }
    } catch (error) {
        console.error(error);
        setErrorMessage("Ocurrió un error inesperado.");
    } finally {         
        if (!showSuccess) { 
            setIsSubmitting(false);
            setStatusText("Generar Ticket");
        }
    }
  };

  // --- VISTA DE ÉXITO ---
  if (showSuccess) {
    return (
        <div className="flex flex-col items-center justify-center h-[70vh]">
            <div className="relative mb-8">
                <motion.div 
                    initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}
                    className="w-28 h-28 bg-green-500 rounded-full flex items-center justify-center shadow-2xl shadow-green-500/30 relative z-10"
                >
                    <motion.span 
                        initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 20 }}
                        className="material-symbols-rounded text-7xl text-white"
                    >
                        check
                    </motion.span>
                </motion.div>
                <motion.div
                    initial={{ scale: 0.8, opacity: 0.5 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
                    className="absolute inset-0 bg-green-500/30 rounded-full z-0"
                />
            </div>
            
            <motion.h2 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="text-4xl font-bold text-slate-900 dark:text-white mb-3 text-center">
                ¡Ticket Creado!
            </motion.h2>
            <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="text-slate-500 dark:text-slate-400 text-center max-w-md text-lg">
                Tu solicitud ha sido registrada correctamente.
            </motion.p>
        </div>
    );
  }

  // --- VISTA FORMULARIO ---
  return (
    <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="flex flex-col gap-8 w-full max-w-[900px] mx-auto pb-12 font-display"
    >
      
      {/* HEADER */}
      <div className="flex items-center gap-4">
          <motion.button 
            whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => navigate(-1)} 
            className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors shadow-sm"
          >
              <span className="material-symbols-rounded text-2xl">arrow_back</span>
          </motion.button>
          <div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Nuevo Ticket</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Reporta una incidencia al departamento de Sistemas</p>
          </div>
      </div>

      <AnimatePresence>
      {errorMessage && (
          <motion.div 
            initial={{ opacity: 0, height: 0, y: -10 }} animate={{ opacity: 1, height: "auto", y: 0 }} exit={{ opacity: 0, height: 0, y: -10 }}
            className="bg-red-100 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 p-4 rounded-2xl flex items-center gap-3"
          >
              <span className="material-symbols-rounded">error</span>
              <p className="font-medium text-sm">{errorMessage}</p>
          </motion.div>
      )}
      </AnimatePresence>

      <Card className="flex flex-col shadow-xl bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 p-0 overflow-hidden rounded-[30px]">
         <div className="p-8 md:p-10 flex flex-col gap-8">
            
            {/* DESCRIPCIÓN */}
            <div className="flex flex-col gap-3 group">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-blue-500 transition-colors">
                    Descripción del problema <span className="text-rose-500">*</span>
                </label>
                <textarea 
                    rows={6}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: No tengo acceso a internet, la impresora parpadea en rojo..." 
                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-base text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all resize-none placeholder:text-slate-400 dark:placeholder:text-slate-600"
                    autoFocus
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* SUCURSAL */}
                <div className="flex flex-col gap-3 group">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-blue-500 transition-colors">Sucursal</label>
                    <div className="relative">
                        <select 
                            value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)} disabled={isLoadingData}
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 outline-none appearance-none transition-all cursor-pointer disabled:opacity-50"
                        >
                            {isLoadingData ? <option className="bg-white dark:bg-slate-900">Cargando...</option> : branchesList.map((branch) => (
                                <option key={branch.iIdBranch} value={branch.iIdBranch} className="bg-white dark:bg-slate-900">
                                    {branch.sBranch || "Sin nombre"} 
                                </option>
                            ))}
                        </select>
                        <span className="material-symbols-rounded absolute right-5 top-4 pointer-events-none text-slate-500 dark:text-slate-400 group-focus-within:text-blue-500 dark:group-focus-within:text-blue-400 transition-colors">expand_more</span>
                    </div>
                </div>

                {/* DEPARTAMENTO */}
                <div className="flex flex-col gap-3 group">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest group-focus-within:text-purple-500 transition-colors">Departamento</label>
                    <div className="relative">
                        <select 
                            value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} disabled={isLoadingData}
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 outline-none appearance-none transition-all cursor-pointer disabled:opacity-50"
                        >
                            {isLoadingData ? <option className="bg-white dark:bg-slate-900">Cargando...</option> : departmentsList.map((dept) => (
                                <option key={dept.iIdDepartment} value={dept.iIdDepartment} className="bg-white dark:bg-slate-900">
                                    {dept.sDepartment || "Sin nombre"}
                                </option>
                            ))}
                        </select>
                        <span className="material-symbols-rounded absolute right-5 top-4 pointer-events-none text-slate-500 dark:text-slate-400 group-focus-within:text-purple-500 dark:group-focus-within:text-purple-400 transition-colors">expand_more</span>
                    </div>
                </div>
            </div>

            {/* UPLOAD AREA */}
            <div className="flex flex-col gap-3">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Evidencia (Opcional)</label>
                
                <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileChange} accept="image/*,.pdf" />

                <motion.div 
                    whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:border-blue-400 dark:hover:border-blue-500 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all group"
                >
                    <div className="p-4 bg-white dark:bg-slate-800 rounded-full mb-4 group-hover:scale-110 group-hover:bg-blue-50 dark:group-hover:bg-blue-500/20 group-hover:text-blue-500 transition-all text-slate-400 dark:text-slate-500 shadow-sm border border-slate-100 dark:border-slate-700">
                        <span className="material-symbols-rounded text-3xl">cloud_upload</span>
                    </div>
                    <p className="text-sm font-medium text-slate-700 dark:text-white group-hover:text-blue-500 transition-colors">Haz clic para subir imágenes</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Soporta JPG, PNG y PDF</p>
                </motion.div>

                {/* LISTA DE ARCHIVOS CON PREVISUALIZACIÓN */}
                <AnimatePresence>
                {fileData.length > 0 && (
                    <div className="flex flex-wrap gap-3 mt-2">
                        {fileData.map((item) => (
                            <motion.div 
                                key={item.id} 
                                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }}
                                className="flex items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-2 pr-4 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-white group shadow-sm overflow-hidden"
                            >
                                {/* PREVISUALIZACIÓN DE IMAGEN */}
                                {item.previewUrl ? (
                                     <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-600">
                                         <img src={item.previewUrl} alt="preview" className="w-full h-full object-cover" />
                                     </div>
                                ) : (
                                    <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center shrink-0 text-blue-500 border border-blue-100 dark:border-blue-800">
                                        <span className="material-symbols-rounded text-xl">description</span>
                                    </div>
                                )}
                                
                                <span className="max-w-[150px] truncate">{item.file.name}</span>
                                <button onClick={() => removeFile(item.id)} className="hover:text-rose-500 text-slate-400 dark:text-slate-500 transition-colors ml-auto">
                                    <span className="material-symbols-rounded text-lg">close</span>
                                </button>
                            </motion.div>
                        ))}
                    </div>
                )}
                </AnimatePresence>
            </div>

         </div>

         {/* FOOTER */}
         <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-4">
             <button onClick={() => navigate(-1)} className="px-6 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-all hover:shadow-sm">
                Cancelar
             </button>
             <motion.button 
                whileHover={!isSubmitting && isValid ? { scale: 1.05 } : {}} whileTap={!isSubmitting && isValid ? { scale: 0.95 } : {}}
                onClick={handleSubmit} 
                // EL BOTÓN SE DESHABILITA SI isValid ES FALSE (solo espacios/renglones)
                disabled={isSubmitting || isLoadingData || !isValid} 
                className={`px-8 py-3 rounded-xl font-bold text-sm shadow-lg flex items-center gap-3 transition-all ${
                    isSubmitting || isLoadingData || !isValid
                        ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed shadow-none"
                        : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20"
                }`}
            >
                 {isSubmitting ? (
                    <>
                        <span className="material-symbols-rounded animate-spin text-xl">progress_activity</span>
                        <span>Procesando...</span>
                    </>
                 ) : (
                    <>
                        <span className="material-symbols-rounded text-xl">send</span>
                        <span>{statusText}</span>
                    </>
                 )}
             </motion.button>
         </div>
      </Card>
    </motion.div>
  );
};