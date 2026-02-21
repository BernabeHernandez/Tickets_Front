import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
// Servicios
import { getTicketById, getTicketFiles, updateTicket, type Ticket } from "../services/ticketService";
import { getStatuses, type Status } from "../services/catalogService";
import { motion, AnimatePresence } from "framer-motion";

export const TicketDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  // --- PERMISOS ---
  const userString = localStorage.getItem('user');
  const userObj = userString ? JSON.parse(userString) : {};
  const userRole = Number(userObj.iIdRol || userObj.roleId || userObj.ildRol || 0);
  const currentUserId = Number(userObj.iIdUser || userObj.idUser || 0);

  const isSupport = [1, 2, 5, 20, 32].includes(userRole);

  // --- ESTADOS ---
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [files, setFiles] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [currentStatusId, setCurrentStatusId] = useState<number>(0);
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // --- NUEVOS ESTADOS PARA EDICIÓN INLINE ---
  const [isEditingDescription, setIsEditingDescription] = useState(false); // Controla el modo edición
  const [descriptionEdit, setDescriptionEdit] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // --- CARGA ---
  useEffect(() => {
    const loadData = async () => {
      if (!id) return;
      setIsLoading(true);
      try {
        const ticketId = Number(id);
        const [ticketData, filesData, statusesData] = await Promise.all([
            getTicketById(ticketId),
            getTicketFiles(ticketId),
            getStatuses()
        ]);

        setTicket(ticketData);
        setFiles(filesData || []);
        setStatuses(statusesData || []);
        
        if (ticketData) {
            setCurrentStatusId(ticketData.iIdStatus);
            setDescriptionEdit(ticketData.sDescription);
        }
      } catch (error) { console.error(error); } finally { setIsLoading(false); }
    };
    loadData();
  }, [id]);

  const isCreator = ticket ? ticket.iIdUserRaisedTask === currentUserId : false;

  // --- GUARDAR ESTATUS ---
  const handleSaveStatus = async () => {
    if (!ticket) return;
    setIsSavingStatus(true);
    try {
        const isCompleted = currentStatusId === 3 || currentStatusId === 4; 
        const payload = {
            sDescription: ticket.sDescription,
            iIdStatus: currentStatusId,
            iIdBranch: ticket.branchId || ticket.iIdBranch,
            iIdDepartment: ticket.departmentId || ticket.iIdDepartment,
            dTaskCompletionDate: isCompleted ? new Date().toISOString() : null,
            bActive: true
        };

        const success = await updateTicket(ticket.iIdTask, payload);
        if (success) {
            setHasChanges(false);
            setTicket({ 
                ...ticket, 
                iIdStatus: currentStatusId, 
                statusName: statuses.find(s => s.iIdStatus === currentStatusId)?.sStatus || ticket.statusName 
            });
        } else { alert("Error al guardar estatus"); }
    } catch (error) { console.error(error); } finally { setIsSavingStatus(false); }
  };

  // --- GUARDAR EDICIÓN (INLINE) ---
  const handleSaveDescription = async () => {
    if (!ticket) return;
    if (!descriptionEdit.trim()) return; // Validación simple

    setIsSavingEdit(true);
    try {
        const payload = {
            sDescription: descriptionEdit, 
            iIdStatus: ticket.iIdStatus,   
            iIdBranch: ticket.branchId || ticket.iIdBranch,
            iIdDepartment: ticket.departmentId || ticket.iIdDepartment,
            dTaskCompletionDate: ticket.dTaskCompletionDate,
            bActive: true
        };
        const success = await updateTicket(ticket.iIdTask, payload);
        if (success) {
            setTicket({ ...ticket, sDescription: descriptionEdit });
            setIsEditingDescription(false); // Salir del modo edición
        } else { alert("Error al editar"); }
    } catch (error) { console.error(error); } finally { setIsSavingEdit(false); }
  };

  const handleCancelEdit = () => {
      setDescriptionEdit(ticket?.sDescription || "");
      setIsEditingDescription(false);
  };

  const formatDate = (d: string) => d ? new Date(d).toLocaleString("es-MX", { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : "-";

  const getStatusColor = (id: number) => {
      switch(id) {
          case 1: return "info"; case 2: return "warning"; case 3: return "success"; 
          case 4: return "success"; case 6: return "danger"; default: return "neutral";
      }
  };

  if (isLoading) return <TicketDetailSkeleton />;
  if (!ticket) return <div className="p-10 text-center text-txt-muted">Ticket no encontrado.</div>;

  return (
    <>
    <style>{`
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-slide-up { animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    `}</style>

    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="flex flex-col gap-8 w-full max-w-[1400px] mx-auto pb-12 font-display text-txt-main"
    >
      
      {/* HEADER DE NAVEGACIÓN */}
      <div className="flex items-center justify-between h-12"> {/* Altura fija para evitar saltos */}
        <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(-1)} 
            className="flex items-center gap-3 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all duration-300 group"
        >
          <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
             <span className="material-symbols-rounded text-xl">arrow_back</span>
          </div>
          <span className="text-sm font-semibold opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all">Volver</span>
        </motion.button>

        {/* --- AQUÍ ESTÁ EL CAMBIO: BOTONES EN EL HEADER --- */}
        {isCreator && (
            <AnimatePresence mode="wait">
                {!isEditingDescription ? (
                    // MODO LECTURA: Mostrar botón "Editar"
                    <motion.button 
                        key="edit-btn"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setIsEditingDescription(true)} 
                        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-white hover:shadow-md transition-all duration-300 font-bold text-sm border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                    >
                        <span className="material-symbols-rounded text-lg">edit</span> Editar
                    </motion.button>
                ) : (
                    // MODO EDICIÓN: Mostrar botones "Cancelar" y "Guardar"
                    <div className="flex items-center gap-2" key="action-btns">
                        <motion.button
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10 }}
                            onClick={handleCancelEdit}
                            className="px-4 py-2.5 rounded-full text-sm font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
                        >
                            Cancelar
                        </motion.button>
                        <motion.button
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={handleSaveDescription}
                            disabled={isSavingEdit || !descriptionEdit.trim()}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg disabled:opacity-50 disabled:pointer-events-none transition-all"
                        >
                            {isSavingEdit ? (
                                <span className="material-symbols-rounded animate-spin text-lg">progress_activity</span>
                            ) : (
                                <>
                                    <span className="material-symbols-rounded text-lg">save</span> Guardar
                                </>
                            )}
                        </motion.button>
                    </div>
                )}
            </AnimatePresence>
        )}
      </div>

      {/* HEADER TICKET */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2">
            <div className="flex flex-col gap-3 w-full lg:w-2/3">
                <div className="flex items-center gap-3">
                   <Badge variant="neutral" className="bg-slate-100 dark:bg-slate-800 text-slate-500 border-0 uppercase tracking-widest text-[10px] font-bold px-3 py-1">Ticket de Soporte</Badge>
                   <span className="text-slate-300 text-sm">•</span>
                   <span className="text-slate-400 text-sm font-medium">{formatDate(ticket.dDateUserCreate)}</span>
                </div>
                
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-txt-main leading-tight flex items-baseline gap-3">
                    <span>{ticket.taskTypeName || "Incidencia"}</span>
                    <span className="text-slate-300 dark:text-slate-600 font-normal opacity-50">#</span>
                    <span className="text-primary font-black text-5xl md:text-6xl drop-shadow-lg">{ticket.iIdTask}</span>
                </h1>
            </div>

            {/* CONTROL DE ESTATUS */}
            <motion.div 
                layout
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="flex items-center gap-3 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md p-2 rounded-[24px] border border-slate-200/50 dark:border-slate-700/50 shadow-sm self-start xl:self-center"
            >
                {isSupport ? (
                    <>
                        <ModernStatusSelector 
                            options={statuses} 
                            selectedId={currentStatusId} 
                            onChange={(id) => {     
                                setCurrentStatusId(id); 
                                setHasChanges(id !== ticket.iIdStatus); 
                            }} 
                        />
                        <AnimatePresence mode="popLayout">
                            {hasChanges && (
                                <motion.button 
                                    layout 
                                    initial={{ scale: 0, opacity: 0, width: 0 }}
                                    animate={{ scale: 1, opacity: 1, width: 48 }} 
                                    exit={{ scale: 0, opacity: 0, width: 0 }}
                                    transition={{ type: "spring", stiffness: 500, damping: 25 }}
                                    onClick={handleSaveStatus} 
                                    disabled={isSavingStatus} 
                                    className="relative flex items-center justify-center w-12 h-12 rounded-full bg-black dark:bg-white text-white dark:text-black shadow-lg overflow-hidden shrink-0"
                                >
                                    {isSavingStatus ? (
                                        <span className="material-symbols-rounded animate-spin text-xl">progress_activity</span>
                                    ) : (
                                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="material-symbols-rounded text-xl">save</motion.span>
                                    )}
                                </motion.button>
                            )}
                        </AnimatePresence>
                    </>
                ) : (
                    <div className="px-5 py-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full font-bold text-sm text-slate-500 flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full bg-${getStatusColor(ticket.iIdStatus)}-500 animate-pulse`}></div>
                        <span className="uppercase tracking-wide">{ticket.statusName || "Estado desconocido"}</span>
                    </div>
                )}
            </motion.div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          
          {/* COLUMNA IZQUIERDA */}
          <div className="xl:col-span-2 flex flex-col gap-6">
              
              {/* --- DESCRIPCIÓN CON MODO EDICIÓN INTEGRADO --- */}
              <Card className={`p-0 bg-white dark:bg-[#1e293b] border ${isEditingDescription ? 'border-blue-500/50 ring-1 ring-blue-500/20' : 'border-slate-200 dark:border-slate-800'} shadow-sm rounded-[24px] overflow-hidden transition-all duration-300`}>
                  <div className="p-6 border-b border-slate-100 dark:border-slate-800/50 bg-slate-50/50 dark:bg-slate-900/20 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                          <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">
                              <span className="material-symbols-rounded text-xl">subject</span>
                          </div>
                          <h3 className="font-bold text-xs text-slate-400 uppercase tracking-widest">Descripción del Problema</h3>
                      </div>
                      {isEditingDescription && <span className="text-[10px] font-bold text-blue-500 bg-blue-500/10 px-2 py-1 rounded">EDITANDO</span>}
                  </div>
                  
                  <div className="p-8">
                      {isEditingDescription ? (
                          <motion.textarea 
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="w-full bg-transparent text-lg md:text-xl font-medium text-slate-700 dark:text-slate-200 leading-relaxed outline-none resize-none min-h-[150px] placeholder:text-slate-400"
                              value={descriptionEdit}
                              onChange={(e) => setDescriptionEdit(e.target.value)}
                              autoFocus
                          />
                      ) : (
                          <motion.p 
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="text-lg md:text-xl font-medium text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap"
                          >
                              {ticket.sDescription}
                          </motion.p>
                      )}
                  </div>
              </Card>

              {/* EVIDENCIAS */}
              <div>
                  <div className="flex items-center justify-between px-2 mb-3">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                          <span className="material-symbols-rounded text-lg">image</span> Evidencia Adjunta
                      </h3>
                  </div>

                  {files.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {files.map((file) => {
                              const isImage = file.sFilePath.match(/\.(jpeg|jpg|gif|png|webp|bmp)$/i);
                              return (
                                  <motion.div 
                                      key={file.iIdTaskFile || Math.random()} 
                                      whileHover={{ scale: 1.02 }}
                                      onClick={() => isImage ? setPreviewImage(file.sFilePath) : window.open(file.sFilePath, '_blank')}
                                      className="group flex items-center gap-4 p-4 rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e293b] hover:shadow-lg transition-all cursor-pointer overflow-hidden"
                                  >
                                      <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-center overflow-hidden relative">
                                          {isImage ? (
                                              <img src={file.sFilePath} alt="evidencia" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                                          ) : (
                                              <span className="material-symbols-rounded text-2xl text-slate-400 group-hover:text-primary transition-colors">description</span>
                                          )}
                                      </div>
                                      <div className="flex flex-col min-w-0">
                                          <p className="text-sm font-bold text-txt-main truncate group-hover:text-primary transition-colors">{file.sFileName || "Archivo Adjunto"}</p>
                                          <p className="text-xs text-slate-400 mt-0.5">
                                              {isImage ? "Clic para ver imagen" : "Clic para descargar"}
                                          </p>
                                      </div>
                                  </motion.div>
                              );
                          })}
                      </div>
                  ) : (
                      <div className="flex flex-col items-center justify-center py-10 text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-900/30">
                          <span className="material-symbols-rounded text-3xl opacity-30 mb-2">image_not_supported</span>
                          <span className="text-xs font-medium">Sin archivos adjuntos</span>
                      </div>
                  )}
              </div>
          </div>

          {/* COLUMNA DERECHA (Detalles - Estático) */}
          <div className="flex flex-col h-full">
              <Card className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 p-6 rounded-[24px] shadow-sm h-fit">
                  <div className="flex items-center gap-3 mb-6 border-b border-slate-100 dark:border-slate-800 pb-4">
                      <span className="material-symbols-rounded text-slate-400">info</span>
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Información General</h3>
                  </div>
                  
                  <div className="flex flex-col gap-6">
                      <div className="flex items-center gap-4 group">
                          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0 transition-transform group-hover:scale-110">
                              <span className="text-xs font-bold">{ticket.userRaisedName?.substring(0,2).toUpperCase()}</span>
                          </div>
                          <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Solicitado por</p>
                              <p className="text-sm font-bold text-txt-main">{ticket.userRaisedName}</p>
                          </div>
                      </div>

                      <div className="space-y-5">
                          <DetailRow icon="store" label="Sucursal" value={ticket.branchName || "No especificada"} color="text-blue-500" bg="bg-blue-500/10" />
                          <DetailRow icon="domain" label="Departamento" value={ticket.departmentName || "General"} color="text-purple-500" bg="bg-purple-500/10" />
                      </div>
                  </div>
              </Card>
          </div>
      </div>

      {/* LIGHTBOX */}
      <AnimatePresence>
      {previewImage && (
        <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-2xl"
            onClick={() => setPreviewImage(null)}
        >
            <motion.button 
                whileHover={{ rotate: 90, scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setPreviewImage(null)} 
                className="absolute top-6 right-6 w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-all z-50 border border-white/10 shadow-xl backdrop-blur-sm"
            >
                <span className="material-symbols-rounded text-2xl">close</span>
            </motion.button>

            <motion.div 
                initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="flex-1 w-full h-full flex items-center justify-center p-8" 
                onClick={(e) => e.stopPropagation()}
            >
                <img src={previewImage} alt="Preview" className="max-h-full max-w-full object-contain rounded-lg shadow-2xl" />
            </motion.div>
            
            <motion.div 
                initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}
                className="pb-8"
            >
                <a href={previewImage} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-6 py-3 bg-white text-black text-sm font-bold rounded-full shadow-xl hover:scale-105 transition-transform">
                    <span className="material-symbols-rounded">visibility</span> Ver Original
                </a>
            </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

    </motion.div>
    </>
  );
};

// --- COMPONENTES AUXILIARES ---

const DetailRow = ({ icon, label, value, color, bg }: any) => (
    <div className="flex items-center gap-4">
        <div className={`w-10 h-10 rounded-xl ${bg} ${color} flex items-center justify-center shrink-0`}>
            <span className="material-symbols-rounded text-xl">{icon}</span>
        </div>
        <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">{label}</p>
            <p className="text-sm font-bold text-txt-main">{value}</p>
        </div>
    </div>
);

const ModernStatusSelector = ({ options, selectedId, onChange }: { options: Status[], selectedId: number, onChange: (id: number) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const getStatusStyle = (id: number) => {
        switch(id) {
            case 1: return { bg: "bg-amber-500", text: "text-amber-500", label: "Pendiente" };
            case 2: return { bg: "bg-blue-500", text: "text-blue-500", label: "Abierto" };
            case 3: return { bg: "bg-indigo-500", text: "text-indigo-500", label: "En Proceso" };
            case 4: return { bg: "bg-emerald-500", text: "text-emerald-500", label: "Completado" };
            case 5: return { bg: "bg-teal-500", text: "text-teal-500", label: "Solucionado" };
            case 6: return { bg: "bg-rose-500", text: "text-rose-500", label: "Cancelado" };
            default: return { bg: "bg-slate-500", text: "text-slate-500", label: "Desconocido" };
        }
    };

    const currentStyle = getStatusStyle(selectedId);
    const selectedOption = options.find(o => o.iIdStatus === selectedId);

    return (
        <div className="relative" ref={containerRef}>
            <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-3 px-5 py-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-300 min-w-[180px] justify-between group shadow-sm ${isOpen ? 'ring-2 ring-primary/30 border-primary/50' : ''}`}
            >
                <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full ${currentStyle.bg} animate-pulse`}></span>
                    <span className="font-bold text-xs text-txt-main tracking-widest uppercase">
                        {selectedOption ? selectedOption.sStatus : currentStyle.label}
                    </span>
                </div>
                <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    className="material-symbols-rounded text-slate-400"
                >
                    expand_more
                </motion.span>
            </motion.button>

            <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50 origin-top-right p-2"
                >
                    <div className="flex flex-col gap-1">
                        {options.map((opt) => {
                            const style = getStatusStyle(opt.iIdStatus);
                            const isSelected = selectedId === opt.iIdStatus;
                            return (
                                <motion.button
                                    key={opt.iIdStatus}
                                    whileHover={{ scale: 1.02, x: 5 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => { onChange(opt.iIdStatus); setIsOpen(false); }}
                                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-left group ${isSelected ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                                >
                                    <div className={`w-2 h-2 rounded-full ${style.bg} transition-all duration-300 ${isSelected ? 'scale-125' : 'opacity-50 group-hover:opacity-100'}`}></div>
                                    <span className={`text-xs font-bold uppercase tracking-wider ${isSelected ? 'text-txt-main' : 'text-slate-500'}`}>{opt.sStatus}</span>
                                    {isSelected && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="material-symbols-rounded text-primary text-lg ml-auto">check</motion.span>}
                                </motion.button>
                            );
                        })}
                    </div>
                </motion.div>
            )}
            </AnimatePresence>
        </div>
    );
};

// --- SKELETON MEJORADO ---
const TicketDetailSkeleton = () => (
    <div className="flex flex-col gap-8 w-full max-w-[1400px] mx-auto pb-12 animate-pulse">
        <div className="h-20 w-full mb-8 rounded-[30px] bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 flex flex-col gap-6">
                <div className="h-64 w-full rounded-[30px] bg-slate-200 dark:bg-slate-800" />
                <div className="h-40 w-full rounded-[30px] bg-slate-200 dark:bg-slate-800" />
            </div>
            <div>
                <div className="h-64 w-full rounded-[30px] bg-slate-200 dark:bg-slate-800" />
            </div>
        </div>
    </div>
);