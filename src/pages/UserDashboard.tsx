import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { getPersonalTasks, type PersonalTask } from "../services/taskService";
import { getTaskTypes, getStatuses, type TaskType, type Status } from "../services/catalogService";

interface ApiAssignedTask {
    iIdTask: number;
    iIdTaskType: number;
    iIdStatus: number;
    taskTypeName: string;
    statusName: string;
    userCreateName: string;
    userAssignedName: string;
    sDescription: string;
    dTaskStartDate: string | null;
    dDateUserCreate: string | null;
}

interface TableSectionProps {
  title: string;
  isLoading: boolean;
  columns: string[];
  children: React.ReactNode;
  onViewAll?: () => void;
  icon?: string;
}

const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
};

const getAvatarGradient = (id: number) => {
    const gradients = ['from-blue-500 to-indigo-600', 'from-emerald-400 to-teal-600', 'from-orange-400 to-rose-500', 'from-purple-500 to-fuchsia-600', 'from-cyan-400 to-blue-600'];
    return gradients[id % gradients.length];
};

export const UserDashboard = () => {
  const navigate = useNavigate();
  
  const [apiPersonalTasks, setApiPersonalTasks] = useState<PersonalTask[]>([]);
  const [assignedToMeTasks, setAssignedToMeTasks] = useState<ApiAssignedTask[]>([]);
  const [delegatedTasks, setDelegatedTasks] = useState<ApiAssignedTask[]>([]);
  
  const [taskTypes, setTaskTypes] = useState<TaskType[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]); 
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const headers = { "Authorization": `Bearer ${token}` };

        const [tasksData, typesData, statusData, assignedRes, delegatedRes] = await Promise.all([
            getPersonalTasks(),
            getTaskTypes(),
            getStatuses(),
            fetch("http://localhost:5000/api/tasks/assigned/assigned-to-me", { headers }),
            fetch("http://localhost:5000/api/tasks/assigned/assigned-by-me", { headers })
        ]);

        const assignedData = assignedRes.ok ? await assignedRes.json() : [];
        const delegatedData = delegatedRes.ok ? await delegatedRes.json() : [];

        setApiPersonalTasks(Array.isArray(tasksData) ? [...tasksData].reverse() : []);
        setAssignedToMeTasks(Array.isArray(assignedData) ? [...assignedData].reverse() : []);
        setDelegatedTasks(Array.isArray(delegatedData) ? [...delegatedData].reverse() : []);
        
        setTaskTypes(Array.isArray(typesData) ? typesData : []);
        setStatuses(Array.isArray(statusData) ? statusData : []);

      } catch (error) {
        console.error("Error cargando dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  // --- CÁLCULO DINÁMICO DE KPIS ---
  const kpisStats = useMemo(() => {
      // Unimos todas las tareas involucradas con el usuario para los KPIs globales
      const allTasks = [...apiPersonalTasks, ...assignedToMeTasks, ...delegatedTasks];
      
      // Eliminamos duplicados por si hay cruce de IDs
      const uniqueTasksMap = new Map();
      allTasks.forEach(t => uniqueTasksMap.set(t.iIdTask, t));
      const uniqueTasks = Array.from(uniqueTasksMap.values());

      return {
          pendientes: uniqueTasks.filter(t => t.iIdStatus === 1).length.toString().padStart(2, '0'),
          abiertas: uniqueTasks.filter(t => t.iIdStatus === 2 || t.iIdStatus === 3).length.toString().padStart(2, '0'), // Unimos Abierto y En Proceso
          completadas: uniqueTasks.filter(t => t.iIdStatus === 4 || t.iIdStatus === 5).length.toString().padStart(2, '0'), // Completado y Solucionado
          canceladas: uniqueTasks.filter(t => t.iIdStatus === 6).length.toString().padStart(2, '0'),
      };
  }, [apiPersonalTasks, assignedToMeTasks, delegatedTasks]);

  const formatApiDate = (dateString: string | null) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("es-MX", { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getTaskTypeName = (id: number) => {
      const type = taskTypes.find(t => t.iIdTaskType === id);
      return type ? type.sTaskType : "General";
  };

  const getStatusConfig = (id: number) => {
    const statusObj = statuses.find(s => s.iIdStatus === id);
    const label = statusObj ? statusObj.sStatus.toUpperCase() : "DESCONOCIDO";
    let className = ""; let variant = "neutral";
    switch (id) {
        case 1: className = "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800"; variant = "warning"; break;
        case 2: className = "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800"; variant = "info"; break;
        case 3: className = "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800"; variant = "info"; break;
        case 4: className = "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"; variant = "success"; break;
        case 5: className = "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800"; variant = "success"; break;
        case 6: className = "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800"; variant = "danger"; break;
        default: className = "bg-slate-100 text-slate-600 border-slate-200";
    }
    return { label, className, variant };
  };

  return (
    <>
    <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.5s ease-out forwards; }
        .delay-1 { animation-delay: 0.1s; } .delay-2 { animation-delay: 0.2s; } .delay-3 { animation-delay: 0.3s; }
    `}</style>

    <div className="flex flex-col gap-8 w-full max-w-[1600px] mx-auto pb-12 font-display text-txt-main animate-fade-in">
      
      <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-txt-main">Mi Dashboard</h1>
            <p className="text-sm text-txt-muted mt-1">Visión general de tus actividades y rendimiento.</p>
          </div>
          <div className="flex items-center gap-3 px-4 py-2 bg-white dark:bg-[#1e293b] rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-sm font-medium text-slate-500">
             <span className="material-symbols-rounded text-blue-500">calendar_today</span>
             <span className="capitalize">{new Date().toLocaleDateString("es-MX", { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </div>
      </div>

      {/* KPIS DINÁMICOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 delay-1 opacity-0 animate-fade-in">
         {[
            { label: "Pendientes", val: kpisStats.pendientes, color: "text-amber-600 dark:text-amber-400", icon: "pending", bg: "bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800" },
            { label: "En Proceso", val: kpisStats.abiertas, color: "text-blue-600 dark:text-blue-400", icon: "sync", bg: "bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800" },
            { label: "Completadas", val: kpisStats.completadas, color: "text-emerald-600 dark:text-emerald-400", icon: "check_circle", bg: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800" },
            { label: "Canceladas", val: kpisStats.canceladas, color: "text-rose-600 dark:text-rose-400", icon: "cancel", bg: "bg-rose-50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-800" },
         ].map((kpi, idx) => (
             <div key={idx} className={`relative p-5 rounded-2xl border ${kpi.bg} shadow-sm hover:shadow-md transition-all duration-300 group overflow-hidden`}>
                <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity transform group-hover:scale-110 duration-500">
                    <span className="material-symbols-rounded text-6xl">{kpi.icon}</span>
                </div>
                <div className="flex flex-col relative z-10">
                    <span className="text-[11px] uppercase font-bold tracking-widest opacity-70 mb-1">{kpi.label}</span>
                    <h3 className={`text-4xl font-extrabold ${kpi.color}`}>{kpi.val}</h3>
                </div>
             </div>
         ))}
      </div>

      <Card className="p-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl flex flex-col lg:flex-row gap-4 items-center justify-between delay-2 opacity-0 animate-fade-in">
          <div className="flex flex-col md:flex-row gap-3 w-full lg:w-auto items-center">
              <div className="relative group w-full md:w-64">
                  <span className="material-symbols-rounded absolute left-3 top-2.5 text-slate-400 group-focus-within:text-blue-500 transition-colors">search</span>
                  <input type="text" placeholder="Buscar tarea rápida..." className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-[#0f172a]/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all text-txt-main" />
              </div>
          </div>
          <div className="flex gap-3 w-full md:w-auto justify-end">
              <button onClick={() => navigate('/my-tasks/new')} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-2">
                  <span className="material-symbols-rounded text-lg">add_task</span> Nueva Tarea
              </button>
          </div>
      </Card>

      <div className="flex flex-col gap-8 delay-3 opacity-0 animate-fade-in">
          <TableSection title="Tareas Asignadas a Mí" icon="inbox" isLoading={isLoading} onViewAll={() => navigate('/my-tasks/assigned')} columns={["ID", "Descripción", "Tipo", "Estatus", "Fecha", "Asignado por"]}>
            {assignedToMeTasks.length === 0 && !isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm">No tienes tareas asignadas a ti en este momento.</td></tr>
            ) : (
                assignedToMeTasks.slice(0, 5).map((task) => {
                    const config = getStatusConfig(task.iIdStatus);
                    return (
                        <tr key={task.iIdTask} onClick={() => navigate(`/my-tasks/${task.iIdTask}`)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-100 dark:border-slate-800 last:border-0 cursor-pointer group">
                            <td className="px-6 py-4 text-xs font-bold text-slate-400 group-hover:text-blue-500 transition-colors">#{task.iIdTask}</td>
                            <td className="px-6 py-4 font-semibold text-sm text-txt-main truncate max-w-[250px]">{task.sDescription}</td>
                            <td className="px-6 py-4"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-800/50 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">{task.taskTypeName}</span></td>
                            <td className="px-6 py-4"><Badge variant={config.variant as any} className={`${config.className} border uppercase text-[10px] tracking-wide font-bold`}>{config.label}</Badge></td>
                            <td className="px-6 py-4 text-xs text-slate-500 font-mono">{formatApiDate(task.dDateUserCreate || task.dTaskStartDate)}</td>
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                    <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${getAvatarGradient(task.iIdTask)} text-white flex items-center justify-center text-[10px] font-bold shadow-sm`}>{getInitials(task.userCreateName)}</div>
                                    <span className="text-xs font-bold text-txt-main">{task.userCreateName}</span>
                                </div>
                            </td>
                        </tr>
                    );
                })
            )}
          </TableSection>

          <TableSection title="Tareas que he Delegado" icon="send" isLoading={isLoading} onViewAll={() => navigate('/my-tasks/delegated')} columns={["ID", "Descripción", "Tipo", "Estatus", "Fecha", "Asignado a"]}>
            {delegatedTasks.length === 0 && !isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm">No has delegado tareas a nadie aún.</td></tr>
            ) : (
                delegatedTasks.slice(0, 5).map((task) => {
                    const config = getStatusConfig(task.iIdStatus);
                    return (
                        <tr key={task.iIdTask} onClick={() => navigate(`/my-tasks/${task.iIdTask}`)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-100 dark:border-slate-800 last:border-0 cursor-pointer group">
                            <td className="px-6 py-4 text-xs font-bold text-slate-400 group-hover:text-blue-500 transition-colors">#{task.iIdTask}</td>
                            <td className="px-6 py-4 font-semibold text-sm text-txt-main truncate max-w-[250px]">{task.sDescription}</td>
                            <td className="px-6 py-4"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-800/50 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">{task.taskTypeName}</span></td>
                            <td className="px-6 py-4"><Badge variant={config.variant as any} className={`${config.className} border uppercase text-[10px] tracking-wide font-bold`}>{config.label}</Badge></td>
                            <td className="px-6 py-4 text-xs text-slate-500 font-mono">{formatApiDate(task.dDateUserCreate || task.dTaskStartDate)}</td>
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                    <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${getAvatarGradient(task.iIdTask + 1)} text-white flex items-center justify-center text-[10px] font-bold shadow-sm`}>{getInitials(task.userAssignedName)}</div>
                                    <span className="text-xs font-bold text-txt-main">{task.userAssignedName}</span>
                                </div>
                            </td>
                        </tr>
                    );
                })
            )}
          </TableSection>

          <TableSection title="Mis Tareas Personales" icon="person" isLoading={isLoading} onViewAll={() => navigate('/my-tasks/personal')} columns={["ID", "Descripción", "Tipo", "Estatus", "Creado", "Inicio"]}>
            {apiPersonalTasks.length === 0 && !isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm">No tienes tareas personales registradas.</td></tr>
            ) : (
                apiPersonalTasks.slice(0, 5).map((task) => {
                    const config = getStatusConfig(task.iIdStatus);
                    const typeName = getTaskTypeName(task.iIdTaskType);
                    return (
                        <tr key={task.iIdTask} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-100 dark:border-slate-800 last:border-0 cursor-pointer group" onClick={() => navigate(`/my-tasks/${task.iIdTask}`)}>
                            <td className="px-6 py-4 text-xs font-bold text-slate-400 group-hover:text-blue-500 transition-colors">#{task.iIdTask}</td>
                            <td className="px-6 py-4 font-semibold text-sm text-txt-main truncate max-w-[250px]">{task.sDescription}</td>
                            <td className="px-6 py-4"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-800/50 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">{typeName}</span></td>
                            <td className="px-6 py-4"><Badge variant={config.variant as any} className={`${config.className} border uppercase text-[10px] tracking-wide font-bold`}>{config.label}</Badge></td>
                            <td className="px-6 py-4 text-xs text-slate-500 font-mono">{formatApiDate(task.dDateUserCreate)}</td>
                            <td className="px-6 py-4 text-xs text-slate-500 font-mono">{formatApiDate(task.dTaskStartDate)}</td>
                        </tr>
                    );
                })
            )}
          </TableSection>
      </div>
    </div>
    </>
  );
};

const TableSection = ({ title, icon, isLoading, columns, children, onViewAll }: TableSectionProps) => {
    return (
        <Card className="flex flex-col shadow-xl bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/20">
                <div className="flex items-center gap-3">
                    {icon && <span className="material-symbols-rounded text-slate-400">{icon}</span>}
                    <h3 className="font-bold text-slate-800 dark:text-white text-base tracking-tight">{title}</h3>
                </div>
                <button onClick={onViewAll} className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-100 dark:border-blue-500/20 transition-all hover:shadow-sm">
                    Ver todo
                </button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                    <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-bold bg-white dark:bg-[#1e293b]">
                            {columns.map((col, i) => <th key={i} className="px-6 py-4">{col}</th>)}
                        </tr>
                    </thead>
                    <tbody className="text-sm bg-white dark:bg-[#1e293b]">
                        {isLoading ? (
                            [...Array(3)].map((_, i) => (
                                <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                                    {columns.map((_, j) => <td key={j} className="px-6 py-4"><Skeleton className="h-8 w-full rounded-md" /></td>)}
                                </tr>
                            ))
                        ) : children}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};