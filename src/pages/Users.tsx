import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";

// Interfaces
interface ApiUser {
  iIdUser: number;
  sUser: string;
  iIdEmployee: number;
  employeeName: string;
  departmentName: string;
  branchName: string;
  roleName: string;
}

interface ApiDepartment {
    iIdDepartment: number;
    sDepartment: string;
}

// --- Funciones Helper para los Avatares Premium ---
const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
};

const getAvatarGradient = (id: number) => {
    const gradients = [
        'from-blue-500 to-indigo-600',
        'from-emerald-400 to-teal-600',
        'from-orange-400 to-rose-500',
        'from-purple-500 to-fuchsia-600',
        'from-cyan-400 to-blue-600'
    ];
    return gradients[id % gradients.length];
};

export const Users = () => {
  const navigate = useNavigate();

  // Estados de datos (SIN isLoading para carga instantánea)
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [departments, setDepartments] = useState<ApiDepartment[]>([]);

  // Estados de filtros y paginación
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRole, setSelectedRole] = useState("Todos");
  const [selectedDept, setSelectedDept] = useState("Todos");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Estados para Modal de Edición de Contraseña
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<ApiUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [editStatus, setEditStatus] = useState<{type: 'success' | 'error', text: string} | null>(null);

  // Estados para Modal de Exportación
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedExportFormat, setSelectedExportFormat] = useState<'pdf' | 'excel' | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Consumo de APIs (Carga directa)
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersRes, deptsRes] = await Promise.all([
            fetch("http://localhost:5000/api/general/users"),
            fetch("http://localhost:5000/api/general/departments")
        ]);
        setUsers(await usersRes.json());
        setDepartments(await deptsRes.json());
      } catch (error) {
        console.error("Error al cargar datos:", error);
      }
    };
    fetchData();
  }, []);

  const uniqueRoles = useMemo(() => {
    const roles = users.map(u => u.roleName);
    return ["Todos", ...new Set(roles.filter(Boolean))];
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesSearch = 
        (user.employeeName?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (user.sUser?.toLowerCase() || "").includes(searchTerm.toLowerCase());
      const matchesRole = selectedRole === "Todos" || user.roleName === selectedRole;
      const matchesDept = selectedDept === "Todos" || user.departmentName === selectedDept;
      return matchesSearch && matchesRole && matchesDept;
    });
  }, [users, searchTerm, selectedRole, selectedDept]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedRole, selectedDept]);

  const getRoleVariant = (role: string) => {
    switch (role?.toUpperCase()) {
      case 'DIRECCION GENERAL': return 'purple';
      case 'SOPORTE': return 'orange';
      case 'VENTAS': return 'blue';
      default: return 'neutral';
    }
  };

  // --- LÓGICA DE EXPORTACIÓN ---
  const handleExportSubmit = () => {
      if (!selectedExportFormat) return;
      setIsExporting(true);
      setTimeout(() => {
          if (selectedExportFormat === 'excel') {
              const headers = ["ID Empleado", "Nombre", "Usuario", "Rol", "Departamento", "Sucursal"];
              const rows = filteredUsers.map(u => [
                  u.iIdEmployee, `"${u.employeeName}"`, u.sUser, `"${u.roleName}"`, `"${u.departmentName}"`, `"${u.branchName}"`
              ]);
              const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
              const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `Directorio_Usuarios_Compers_${new Date().toISOString().split('T')[0]}.csv`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
          } else if (selectedExportFormat === 'pdf') {
              window.print();
          }
          setIsExporting(false); setIsExportModalOpen(false); setSelectedExportFormat(null);
      }, 1200);
  };

  // Lógica Actualizar Contraseña
  const handlePasswordUpdate = async (e: React.FormEvent) => {
      e.preventDefault();
      setEditStatus(null);
      const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{6,}$/;
      if (!newPassword) {
          setEditStatus({ type: 'error', text: 'La contraseña no puede estar vacía.'}); return;
      } else if (!passwordRegex.test(newPassword)) {
          setEditStatus({ type: 'error', text: 'Debe tener mínimo 6 caracteres, 1 mayúscula y 1 número.'}); return;
      }
      setIsEditSubmitting(true);
      try {
          const token = localStorage.getItem('token');
          const response = await fetch("http://localhost:5000/api/users/admin/change-password", {
              method: "PUT",
              headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
              body: JSON.stringify({ sUser: userToEdit?.sUser, sNewPassword: newPassword })
          });
          if (!response.ok) throw new Error("Error al actualizar la contraseña");
          setEditStatus({ type: 'success', text: '¡Contraseña actualizada exitosamente!'});
          setTimeout(() => { setIsEditModalOpen(false); setUserToEdit(null); }, 2000);
      } catch (error: any) {
          setEditStatus({ type: 'error', text: error.message || 'Error al conectar con el servidor.'});
      } finally {
          setIsEditSubmitting(false);
      }
  };

  const openEditModal = (user: ApiUser) => {
      setUserToEdit(user); setNewPassword(""); setEditStatus(null); setShowEditPassword(false); setIsEditModalOpen(true);
  };

  // --- COMPONENTE SELECTOR PERSONALIZADO ---
  const FilterSelect = ({ value, onChange, options, icon, label }: any) => {
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setIsOpen(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="flex flex-col gap-1.5 w-full md:w-56" ref={wrapperRef}>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 ml-1">{label}</label>
            <div className="relative group">
                <span className="material-symbols-rounded absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-hover:text-blue-500 z-20">{icon}</span>
                <div 
                    onClick={() => setIsOpen(!isOpen)}
                    className="w-full pl-11 pr-5 py-3 bg-white dark:bg-[#0f172a]/50 border-2 border-slate-200 dark:border-slate-700/60 rounded-xl text-sm text-slate-700 dark:text-slate-200 font-medium cursor-pointer flex justify-between items-center transition-all duration-300 hover:border-blue-500 dark:hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-[#0f172a]/80"
                >
                    <span className="truncate pr-2">{value}</span>
                    <span className={`material-symbols-rounded text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180 text-blue-500' : ''}`}>expand_more</span>
                </div>

                <div className={`absolute top-full right-0 w-full md:w-64 mt-2 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-xl z-[100] overflow-hidden origin-top transition-all duration-300 ease-out ${isOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'}`}>
                    <ul className="max-h-60 overflow-y-auto custom-scrollbar p-2">
                        {options.map((opt: string) => (
                            <li 
                                key={opt}
                                onClick={() => { onChange(opt); setIsOpen(false); }}
                                className={`px-4 py-3 text-sm cursor-pointer rounded-xl transition-colors flex items-center gap-3 ${value === opt ? 'bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 font-bold' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'}`}
                            >
                                <span className={`material-symbols-rounded text-[20px] ${value === opt ? 'opacity-100' : 'opacity-0'}`}>check</span>
                                <span className="truncate">{opt}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-[1600px] mx-auto pb-12 font-display text-slate-900 dark:text-white animate-enter relative">
      
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 px-2 print:hidden">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white transition-all">Directorio de Usuarios</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">Administra el acceso al sistema, asignaciones y roles del personal.</p>
        </div>
        <button 
          onClick={() => navigate('/users/new')}
          className="group flex items-center gap-3 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3.5 rounded-2xl font-bold shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 hover:-translate-y-1 transition-all duration-300 active:scale-95 text-base"
        >
           <span className="material-symbols-rounded text-[24px] transition-transform duration-500 group-hover:rotate-180">add</span>
           Crear Usuario
        </button>
      </div>

      {/* TARJETA PRINCIPAL */}
      <div className="animate-enter" style={{ animationDelay: '100ms', animationFillMode: 'forwards' }}>
          <Card className="flex flex-col shadow-xl dark:shadow-black/20 border border-slate-200 dark:border-slate-700/50 bg-white dark:bg-[#1e293b]/90 backdrop-blur-2xl overflow-visible mt-2 rounded-[24px] min-h-[700px]">
            
            {/* TOOLBAR DE FILTROS */}
            <div className="p-6 border-b border-slate-200 dark:border-slate-700/50 flex flex-col lg:flex-row gap-6 justify-between items-end bg-slate-50/50 dark:bg-slate-800/30 rounded-t-[24px] print:hidden">
              
              <div className="w-full lg:max-w-md flex flex-col gap-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 ml-1">Búsqueda rápida</label>
                  <div className="relative text-slate-500 group">
                      <span className="material-symbols-rounded absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500">search</span>
                      <input 
                        type="text" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Buscar por nombre, usuario..." 
                        className="w-full pl-12 pr-5 py-3 bg-white dark:bg-[#0f172a]/50 border-2 border-slate-200 dark:border-slate-700/60 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all duration-300 hover:border-blue-500/50"
                      />
                  </div>
              </div>

              <div className="flex flex-col md:flex-row gap-4 w-full lg:w-auto items-end">
                  <FilterSelect label="Filtrar por Rol" icon="admin_panel_settings" value={selectedRole} onChange={setSelectedRole} options={uniqueRoles} />
                  <FilterSelect label="Filtrar por Departamento" icon="domain" value={selectedDept} onChange={setSelectedDept} options={['Todos', ...departments.map(d => d.sDepartment)]} />
                  
                  <button 
                    onClick={() => { setIsExportModalOpen(true); setSelectedExportFormat(null); }}
                    className="flex items-center justify-center gap-2 px-5 py-3 bg-white dark:bg-[#0f172a]/50 border-2 border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-700 dark:text-slate-200 font-medium hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-500 dark:hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-[#0f172a]/80 transition-all duration-300 active:scale-95 h-[48px]" 
                    title="Exportar Lista"
                  >
                    <span className="material-symbols-rounded text-[22px]">download</span>
                    <span className="hidden sm:inline">Exportar</span>
                  </button>
              </div>
            </div>
            
            {/* TABLA SIN SKELETONS (Carga Inmediata) */}
            <div className="overflow-x-auto overflow-y-hidden flex-1 relative">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                    <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold bg-slate-100/50 dark:bg-slate-800/50 sticky top-0 z-10">
                            <th className="px-8 py-5">Nombre de Empleado</th>
                            <th className="px-6 py-5">Usuario</th>
                            <th className="px-6 py-5">Rol</th>
                            <th className="px-6 py-5">Departamento</th>
                            <th className="px-6 py-5">Sucursal</th>
                            <th className="px-8 py-5 text-right print:hidden">Acciones</th>
                        </tr>
                    </thead>
                    <tbody key={`page-${currentPage}`} className="text-sm animate-fade-in">
                        {paginatedUsers.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-8 py-32 text-center text-slate-500 dark:text-slate-400">
                                <div className="flex flex-col items-center gap-3 animate-enter">
                                   <span className="material-symbols-rounded text-6xl opacity-40">person_search</span>
                                   <p className="text-lg">No se encontraron usuarios con los filtros actuales.</p>
                                </div>
                              </td>
                            </tr>
                        ) : (
                           paginatedUsers.map((user) => (
                              <tr key={user.iIdUser} className="hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors duration-200 border-b border-slate-200 dark:border-slate-700/40 last:border-0">
                                  <td className="px-8 py-5">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-[15px] shadow-md bg-gradient-to-br ${getAvatarGradient(user.iIdUser)} ring-2 ring-white dark:ring-slate-800 transition-transform duration-300 hover:scale-110`}>
                                            {getInitials(user.employeeName)}
                                        </div>
                                        <div className="flex flex-col">
                                          <span className="font-bold text-slate-900 dark:text-white transition-colors duration-200 text-base">{user.employeeName}</span>
                                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">ID: {user.iIdEmployee}</span>
                                        </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-5 text-slate-600 dark:text-slate-300 font-semibold">@{user.sUser}</td>
                                  <td className="px-6 py-5">
                                    <Badge variant={getRoleVariant(user.roleName) as any} className="uppercase text-[11px] font-bold tracking-wider px-3 py-1.5 backdrop-blur-md shadow-sm" animate>
                                        {user.roleName}
                                    </Badge>
                                  </td>
                                  <td className="px-6 py-5 text-slate-600 dark:text-slate-300">{user.departmentName}</td>
                                  <td className="px-6 py-5 text-slate-600 dark:text-slate-300">{user.branchName}</td>
                                  <td className="px-8 py-5 text-right print:hidden">
                                    <div className="flex items-center justify-end gap-3">
                                        <button 
                                            onClick={() => openEditModal(user)}
                                            className="p-2.5 text-slate-400 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 rounded-xl transition-all duration-200 hover:scale-110 active:scale-95 shadow-sm" 
                                            title="Cambiar Contraseña"
                                        >
                                            <span className="material-symbols-rounded text-[20px] block">password</span>
                                        </button>
                                    </div>
                                  </td>
                              </tr>
                           ))
                        )}
                    </tbody>
                </table>
            </div>
            
            {/* PAGINACIÓN */}
            <div className="p-6 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50/50 dark:bg-transparent rounded-b-[24px] print:hidden">
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                   Mostrando {filteredUsers.length > 0 ? startIndex + 1 : 0} a {Math.min(startIndex + itemsPerPage, filteredUsers.length)} de {filteredUsers.length} resultados
                </p>
                <div className="flex items-center gap-2">
                    <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} className="px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0f172a]/50 border border-slate-200 dark:border-slate-700/60 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                      Anterior
                    </button>
                    <div className="flex items-center gap-1 hidden md:flex">
                      {[...Array(totalPages)].map((_, idx) => {
                        const page = idx + 1;
                        if (totalPages > 7 && page > 2 && page < totalPages - 1 && Math.abs(page - currentPage) > 1) {
                             if (page === 3 && currentPage > 4) return <span key="dots1" className="px-2 text-slate-400 font-bold">...</span>;
                             if (page === totalPages - 2 && currentPage < totalPages - 3) return <span key="dots2" className="px-2 text-slate-400 font-bold">...</span>;
                             return null;
                        }
                        return (
                          <button key={page} onClick={() => setCurrentPage(page)} className={`w-10 h-10 flex items-center justify-center rounded-xl text-sm font-bold transition-all duration-300 active:scale-95 ${ currentPage === page ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:-translate-y-0.5" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" }`}>
                            {page}
                          </button>
                        );
                      })}
                    </div>
                    <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0} className="px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0f172a]/50 border border-slate-200 dark:border-slate-700/60 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                      Siguiente
                    </button>
                </div>
            </div>
          </Card>
      </div>

      {/* --- MODAL DE EXPORTACIÓN --- */}
      {isExportModalOpen && (
         // USO DE INSET-0 PARA CENTRADO PERFECTO
         <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-fade-in" onClick={() => !isExporting && setIsExportModalOpen(false)} />
            
            <div className="relative w-full max-w-md bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700/60 rounded-[32px] shadow-2xl overflow-hidden animate-scale-in flex flex-col p-8">
                <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 rounded-3xl flex items-center justify-center mb-4 shadow-inner border border-slate-200 dark:border-slate-700/50">
                        <span className="material-symbols-rounded text-4xl">cloud_download</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Exportar Directorio</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">
                        Se exportarán los <span className="font-bold text-blue-500">{filteredUsers.length}</span> usuarios seleccionados en los filtros actuales.
                    </p>
                </div>

                <div className="flex flex-col gap-4 mb-8">
                    <button 
                        onClick={() => setSelectedExportFormat('excel')}
                        className={`group relative overflow-hidden flex items-center gap-4 p-4 rounded-2xl border-2 transition-all duration-300 text-left ${selectedExportFormat === 'excel' ? 'border-green-500 bg-green-50/50 dark:bg-green-500/10 shadow-md scale-[1.02]' : 'border-slate-200 dark:border-slate-700/60 bg-white dark:bg-[#0f172a]/50 hover:border-green-400 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95'}`}
                    >
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-300 ${selectedExportFormat === 'excel' ? 'bg-green-500 text-white shadow-lg shadow-green-500/30' : 'bg-slate-100 dark:bg-slate-800/80 text-green-500 group-hover:bg-green-500 group-hover:text-white'}`}>
                            <span className="material-symbols-rounded text-2xl">table_view</span>
                        </div>
                        <div>
                            <p className={`font-bold text-base transition-colors ${selectedExportFormat === 'excel' ? 'text-green-700 dark:text-green-400' : 'text-slate-900 dark:text-white'}`}>Hoja de Excel (CSV)</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Ideal para análisis de datos.</p>
                        </div>
                        {selectedExportFormat === 'excel' && <span className="material-symbols-rounded absolute right-4 text-green-500 text-2xl animate-scale-in">check_circle</span>}
                    </button>

                    <button 
                        onClick={() => setSelectedExportFormat('pdf')}
                        className={`group relative overflow-hidden flex items-center gap-4 p-4 rounded-2xl border-2 transition-all duration-300 text-left ${selectedExportFormat === 'pdf' ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-500/10 shadow-md scale-[1.02]' : 'border-slate-200 dark:border-slate-700/60 bg-white dark:bg-[#0f172a]/50 hover:border-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95'}`}
                    >
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-300 ${selectedExportFormat === 'pdf' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30' : 'bg-slate-100 dark:bg-slate-800/80 text-rose-500 group-hover:bg-rose-500 group-hover:text-white'}`}>
                            <span className="material-symbols-rounded text-2xl">picture_as_pdf</span>
                        </div>
                        <div>
                            <p className={`font-bold text-base transition-colors ${selectedExportFormat === 'pdf' ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>Documento PDF</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Formato ideal para imprimir.</p>
                        </div>
                        {selectedExportFormat === 'pdf' && <span className="material-symbols-rounded absolute right-4 text-rose-500 text-2xl animate-scale-in">check_circle</span>}
                    </button>
                </div>

                <div className="flex gap-4">
                    <button 
                        onClick={() => { setIsExportModalOpen(false); setSelectedExportFormat(null); }}
                        disabled={isExporting}
                        className="flex-1 py-4 font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-2xl transition-all active:scale-95 disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button 
                        onClick={handleExportSubmit}
                        disabled={!selectedExportFormat || isExporting}
                        className="flex-[1.5] flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 hover:-translate-y-0.5"
                    >
                        {isExporting ? <span className="material-symbols-rounded animate-spin">progress_activity</span> : <><span className="material-symbols-rounded text-[20px]">save_alt</span>Exportar</>}
                    </button>
                </div>
            </div>
         </div>
      )}

      {/* --- MODAL DE EDICIÓN --- */}
      {isEditModalOpen && userToEdit && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-fade-in" onClick={() => !isEditSubmitting && setIsEditModalOpen(false)} />
            
            <div className="relative w-full max-w-md bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700/60 rounded-[32px] shadow-2xl overflow-hidden animate-scale-in flex flex-col">
                <div className="p-8 border-b border-slate-100 dark:border-slate-700/50 flex flex-col gap-2">
                    <div className="w-14 h-14 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-3xl flex items-center justify-center mb-2 shadow-inner border border-blue-100 dark:border-blue-500/20">
                        <span className="material-symbols-rounded text-3xl">lock_reset</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Cambiar Contraseña</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Asignando nueva credencial para <span className="font-bold text-blue-500">@{userToEdit.sUser}</span></p>
                </div>

                <form onSubmit={handlePasswordUpdate} className="p-8 flex flex-col gap-6">
                    {editStatus?.type === 'success' ? (
                        <div className="py-6 flex flex-col items-center justify-center text-center animate-enter">
                            <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mb-4 shadow-lg shadow-green-500/30 animate-scale-in">
                                <span className="material-symbols-rounded text-4xl">check</span>
                            </div>
                            <p className="text-xl font-bold text-slate-800 dark:text-white mb-2">¡Completado!</p>
                            <p className="text-slate-500 text-sm font-medium">{editStatus.text}</p>
                        </div>
                    ) : (
                        <>
                            <div className="group relative">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 ml-1 transition-colors group-focus-within:text-blue-500">Nueva Contraseña</label>
                                <div className="relative flex items-center">
                                    <span className="material-symbols-rounded absolute left-4 text-slate-400 transition-colors group-focus-within:text-blue-500 z-20">key</span>
                                    <input 
                                        type={showEditPassword ? "text" : "password"} 
                                        value={newPassword}
                                        onChange={(e) => { setNewPassword(e.target.value); if(editStatus?.type === 'error') setEditStatus(null); }}
                                        className={`w-full pl-12 pr-14 py-4 bg-white dark:bg-[#0f172a]/50 border-2 ${editStatus?.type === 'error' ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200 dark:border-slate-700/60'} rounded-2xl text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-all duration-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 shadow-sm focus:shadow-md relative z-10`}
                                        placeholder="Ingresa la nueva clave" 
                                    />
                                    <button 
                                        type="button" 
                                        onClick={() => setShowEditPassword(!showEditPassword)}
                                        className="absolute right-4 p-2 text-slate-400 hover:text-blue-500 z-20 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all active:scale-90"
                                    >
                                        <span className="material-symbols-rounded text-[22px] block">{showEditPassword ? 'visibility_off' : 'visibility'}</span>
                                    </button>
                                </div>
                                {editStatus?.type === 'error' && (
                                    <p className="text-rose-500 text-sm mt-3 font-medium animate-shake flex items-start gap-1">
                                        <span className="material-symbols-rounded text-base mt-0.5">error</span>{editStatus.text}
                                    </p>
                                )}
                            </div>
                            <div className="flex gap-4 mt-4">
                                <button type="button" onClick={() => setIsEditModalOpen(false)} className="flex-1 py-4 font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-2xl transition-all active:scale-95">
                                    Cancelar
                                </button>
                                <button type="submit" disabled={isEditSubmitting || !newPassword} className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:shadow-none hover:-translate-y-0.5 disabled:hover:translate-y-0">
                                    {isEditSubmitting ? <span className="material-symbols-rounded animate-spin">progress_activity</span> : <>Guardar</>}
                                </button>
                            </div>
                        </>
                    )}
                </form>
            </div>
        </div>
      )}
    </div>
  );
};