import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";

// --- Interfaces ---
interface Role { iIdRol: number; sRol: string; }
interface Department { iIdDepartment: number; sDepartment: string; }
interface Branch { iIdBranch: number; sBranch: string; }

// --- Usuario Actual Fijo (Requisito) ---
const CURRENT_USER_ID = 33;

export const CreateUser = () => {
  const navigate = useNavigate();
  const [isLoadingLists, setIsLoadingLists] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  // Estados visuales adicionales
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{[key: string]: boolean | string}>({});

  // Listas
  const [rolesList, setRolesList] = useState<Role[]>([]);
  const [deptsList, setDeptsList] = useState<Department[]>([]);
  const [branchesList, setBranchesList] = useState<Branch[]>([]);

  // Datos del Formulario
  const [formData, setFormData] = useState({
    sName: "",
    sLastName: "",
    sUser: "",
    sPass: "",
    iIdRol: 0,
    iIdDepartment: 0,
    iIdBranch: 0,
    iIdUserCreate: CURRENT_USER_ID
  });

  // 1. Cargar datos
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [rolesRes, deptsRes, branchesRes] = await Promise.all([
          fetch("http://localhost:5000/api/general/roles"),
          fetch("http://localhost:5000/api/general/departments"),
          fetch("http://localhost:5000/api/general/branches")
        ]);
        setRolesList(await rolesRes.json());
        setDeptsList(await deptsRes.json());
        setBranchesList(await branchesRes.json());
      } catch (error) {
        setStatusMessage({ type: 'error', text: 'Error de conexión con el servidor de catálogos.' });
      } finally {
        setIsLoadingLists(false);
      }
    };
    if (CURRENT_USER_ID === 33) fetchOptions();
  }, []);

  // 2. Manejo de cambios estándar
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => { const newErrors = { ...prev }; delete newErrors[name]; return newErrors; });
    }
  };

  // Manejo de cambios para Selects
  const handleSelectChange = (name: string, value: number) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
        setErrors(prev => { const newErrors = { ...prev }; delete newErrors[name]; return newErrors; });
    }
  };

  // 3. Envío y Validación
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const newErrors: {[key: string]: boolean | string} = {};
    if (!formData.sName) newErrors.sName = true;
    if (!formData.sLastName) newErrors.sLastName = true;
    
    if (!formData.sUser) {
        newErrors.sUser = true;
    } else if (/\s/.test(formData.sUser)) {
        newErrors.sUser = "El usuario no puede contener espacios.";
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{6,}$/;
    if (!formData.sPass) {
        newErrors.sPass = true;
    } else if (!passwordRegex.test(formData.sPass)) {
        newErrors.sPass = "Debe tener al menos 6 caracteres, 1 mayúscula y 1 número.";
    }

    if (formData.iIdRol === 0) newErrors.iIdRol = true;
    if (formData.iIdDepartment === 0) newErrors.iIdDepartment = true;
    if (formData.iIdBranch === 0) newErrors.iIdBranch = true;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const specificError = Object.values(newErrors).find(err => typeof err === 'string');
      setStatusMessage({ 
          type: 'error', 
          text: specificError ? (specificError as string) : 'Por favor, corrige los campos marcados en rojo.' 
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const token = localStorage.getItem('token'); 
      const response = await fetch("http://localhost:5000/api/users/admin/register", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}` 
        },
        body: JSON.stringify(formData)
      });

      let data;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
          data = await response.json();
      } else {
          const text = await response.text();
          throw new Error(text || `Error de servidor: ${response.status}`);
      }

      if (response.ok) {
        setIsSuccess(true);
        setTimeout(() => navigate('/users'), 2800);
      } else {
        throw new Error(data.message || "Error al crear el usuario");
      }

    } catch (error: any) {
        setStatusMessage({ type: 'error', text: error.message || 'Error al intentar registrar al usuario.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderError = (fieldName: string) => {
      const error = errors[fieldName];
      if (typeof error === 'string') {
          return <p className="text-rose-500 text-sm mt-2 ml-1 font-medium animate-fade-in flex items-center gap-1"><span className="material-symbols-rounded text-base">error</span>{error}</p>;
      }
      return null;
  };

  if (CURRENT_USER_ID !== 33) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500 animate-enter">
        <span className="material-symbols-rounded text-6xl mb-4 text-rose-500 opacity-80">lock</span>
        <h2 className="text-2xl font-bold text-white">Acceso Restringido</h2>
      </div>
    );
  }

  // Estilos Base
  const labelStyle = "block text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 ml-1 transition-colors group-focus-within:text-blue-500";
  const iconStyle = "material-symbols-rounded absolute left-4 text-slate-400 transition-colors group-focus-within:text-blue-500 z-20";
  
  // Función para obtener las clases del input (agregado pl-12 para el icono)
  const getInputStyle = (fieldName: string) => `
    w-full pl-12 pr-5 py-4 bg-white dark:bg-[#162032] 
    border-2 ${errors[fieldName] ? 'border-rose-500 dark:border-rose-500 ring-4 ring-rose-500/10' : 'border-slate-300 dark:border-slate-600'} 
    rounded-2xl text-base text-slate-900 dark:text-white placeholder:text-slate-400 
    outline-none transition-all duration-300 
    focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/20 
    shadow-sm focus:shadow-xl relative z-10
  `;

  // --- COMPONENTE SELECTOR MEJORADO CON ICONO Y HOVER ---
  const CustomSelect = ({ name, options, value, onChange, placeholder, hasError, icon }: any) => {
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedOption = options.find((opt: any) => opt.value === value);

    return (
        <div className="relative group" ref={wrapperRef}>
            {/* Icono del Select */}
            <span className={`${iconStyle} top-1/2 -translate-y-1/2`}>{icon}</span>
            
            {/* Trigger del Select */}
            <div 
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full pl-12 pr-5 py-4 bg-white dark:bg-[#162032] border-2 ${hasError ? 'border-rose-500 dark:border-rose-500 ring-4 ring-rose-500/10' : 'border-slate-300 dark:border-slate-600'} rounded-2xl text-base ${value === 0 ? 'text-slate-400' : 'text-slate-900 dark:text-white font-medium'} cursor-pointer flex justify-between items-center transition-all duration-300 hover:border-blue-500 dark:hover:border-blue-400 shadow-sm hover:shadow-md group-hover:border-blue-500/50`}
            >
                <span className="truncate pr-4">{selectedOption ? selectedOption.label : placeholder}</span>
                <span className={`material-symbols-rounded text-slate-400 transition-transform duration-500 ease-in-out group-hover:text-blue-500 ${isOpen ? 'rotate-180 text-blue-500' : ''}`}>expand_more</span>
            </div>

            {/* Lista desplegable con HOVER MEJORADO */}
            <div className={`absolute top-full left-0 w-full mt-2 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-[100] overflow-hidden origin-top transition-all duration-300 ease-out ${isOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'}`}>
                <ul className="max-h-80 overflow-y-auto custom-scrollbar p-2">
                    {options.map((opt: any) => (
                        <li 
                            key={opt.value}
                            onClick={() => { onChange(name, opt.value); setIsOpen(false); }}
                            // CLASES DE HOVER MEJORADAS AQUÍ:
                            className={`px-4 py-3 text-sm cursor-pointer rounded-xl transition-colors flex items-center gap-3 ${value === opt.value ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-semibold' : 'text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-700 dark:hover:text-blue-300'}`}
                        >
                            <span className={`material-symbols-rounded text-[20px] transition-opacity ${value === opt.value ? 'opacity-100' : 'opacity-0'}`}>check</span>
                            <span className="truncate">{opt.label}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-[1100px] mx-auto pb-16 font-display text-slate-900 dark:text-white relative">
      {/* HEADER */}
      <div className="flex items-center gap-5 animate-fade-in">
        <button onClick={() => navigate('/users')} className="p-3 rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 transition-all duration-300 hover:scale-105 active:scale-95 group hover:shadow-md">
            <span className="material-symbols-rounded text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">arrow_back</span>
        </button>
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Nuevo Usuario</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">Registra un nuevo colaborador en el sistema Compers.</p>
        </div>
      </div>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="relative animate-enter" style={{ animationDelay: '100ms', animationFillMode: 'forwards' }}>
        <Card className="shadow-2xl dark:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)] border border-slate-200/60 dark:border-slate-700/40 bg-white/80 dark:bg-[#1e293b]/60 backdrop-blur-2xl overflow-visible rounded-[32px] p-10 min-h-[600px] relative transition-all duration-500">
          
          {isLoadingLists && (
             <div className="absolute inset-0 bg-white/80 dark:bg-[#0f172a]/80 backdrop-blur-lg z-50 flex items-center justify-center transition-all rounded-[32px]">
                <div className="flex flex-col items-center gap-5 p-8 bg-white dark:bg-[#1e293b] rounded-3xl shadow-2xl">
                    <span className="material-symbols-rounded animate-spin text-5xl text-blue-500">progress_activity</span>
                    <p className="text-lg font-medium text-slate-600 dark:text-slate-300">Conectando con el servidor...</p>
                </div>
             </div>
          )}

          {isSuccess ? (
              /* PANTALLA DE ÉXITO */
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-transparent animate-enter px-4 rounded-[32px]">
                  <div className="w-32 h-32 bg-green-500/20 rounded-full flex items-center justify-center mb-8 animate-pulse-slow">
                      <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(34,197,94,0.6)] animate-scale-in">
                          <span className="material-symbols-rounded text-white text-6xl">check_circle</span>
                      </div>
                  </div>
                  <h2 className="text-4xl font-bold text-slate-900 dark:text-white mb-4">¡Usuario Creado!</h2>
                  <p className="text-xl text-slate-500 dark:text-slate-400 text-center max-w-lg">
                      El perfil de <span className="font-bold text-blue-500">@{formData.sUser}</span> se ha guardado y configurado exitosamente.
                  </p>
                  <div className="mt-12 flex items-center gap-3 animate-fade-in">
                      <span className="material-symbols-rounded animate-spin text-blue-500">hourglass_top</span>
                      <p className="text-sm text-slate-400">Redirigiendo al directorio...</p>
                  </div>
              </div>
          ) : (
            
          /* FORMULARIO CON ICONOS */
          <form onSubmit={handleSubmit} className={`flex flex-col gap-10 transition-opacity duration-500 ${isSubmitting ? 'opacity-40 pointer-events-none blur-sm' : 'opacity-100'}`}>
            
            {/* SECCIÓN 1 */}
            <div>
                <h3 className="text-xl font-semibold mb-8 flex items-center gap-4 text-slate-800 dark:text-white border-b border-slate-200 dark:border-slate-700/50 pb-5">
                    <div className="p-2 bg-blue-500/15 rounded-xl shadow-sm"><span className="material-symbols-rounded text-blue-600 text-2xl block">badge</span></div>
                    Información Personal y de Acceso
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
                    <div className="group relative">
                        <label className={labelStyle}>Nombre(s) *</label>
                        <div className="relative flex items-center">
                            <span className={iconStyle}>person</span>
                            <input type="text" name="sName" value={formData.sName} onChange={handleChange} className={getInputStyle('sName')} placeholder="Ej. Daniel" />
                        </div>
                        {renderError('sName')}
                    </div>
                    <div className="group relative">
                        <label className={labelStyle}>Apellidos *</label>
                        <div className="relative flex items-center">
                             <span className={iconStyle}>group</span>
                            <input type="text" name="sLastName" value={formData.sLastName} onChange={handleChange} className={getInputStyle('sLastName')} placeholder="Ej. Ortiz" />
                        </div>
                        {renderError('sLastName')}
                    </div>
                    
                    <div className="group relative">
                        <label className={labelStyle}>Usuario *</label>
                        <div className="relative flex items-center">
                            <span className={`absolute left-5 font-bold text-lg z-20 transition-colors ${errors.sUser ? 'text-rose-500' : 'text-slate-400 group-focus-within:text-blue-500'}`}>@</span>
                            <input type="text" name="sUser" value={formData.sUser} onChange={handleChange} className={`${getInputStyle('sUser')} pl-12`} placeholder="dani.ortiz" />
                        </div>
                        {renderError('sUser')}
                    </div>

                    <div className="group relative">
                        <label className={labelStyle}>Contraseña *</label>
                        <div className="relative flex items-center">
                            <span className={iconStyle}>lock</span>
                            <input 
                              type={showPassword ? "text" : "password"} 
                              name="sPass" 
                              value={formData.sPass} 
                              onChange={handleChange} 
                              className={`${getInputStyle('sPass')} pr-14 pl-12`} 
                              placeholder="••••••••" 
                            />
                            <button 
                              type="button" 
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-4 p-2 text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 z-20 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-all duration-300 active:scale-90"
                            >
                                <span className="material-symbols-rounded text-[22px] block">
                                    {showPassword ? 'visibility_off' : 'visibility'}
                                </span>
                            </button>
                        </div>
                        {renderError('sPass')}
                    </div>
                </div>
            </div>

             {/* SECCIÓN 2 CON SELECTS E ICONOS */}
            <div>
                <h3 className="text-xl font-semibold mb-8 flex items-center gap-4 text-slate-800 dark:text-white border-b border-slate-200 dark:border-slate-700/50 pb-5">
                    <div className="p-2 bg-orange-500/15 rounded-xl shadow-sm"><span className="material-symbols-rounded text-orange-600 text-2xl block">work_outline</span></div>
                    Asignación de Rol y Ubicación
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-8">
                    
                    <div className="group relative z-30">
                        <label className={labelStyle}>Rol *</label>
                        <CustomSelect 
                            name="iIdRol" 
                            value={formData.iIdRol} 
                            onChange={handleSelectChange} 
                            hasError={errors.iIdRol}
                            placeholder="Seleccionar Rol..."
                            icon="admin_panel_settings" // Icono añadido
                            options={rolesList.map(r => ({ value: r.iIdRol, label: r.sRol }))} 
                        />
                        {renderError('iIdRol')}
                    </div>

                    <div className="group relative z-20">
                        <label className={labelStyle}>Departamento *</label>
                        <CustomSelect 
                            name="iIdDepartment" 
                            value={formData.iIdDepartment} 
                            onChange={handleSelectChange} 
                            hasError={errors.iIdDepartment}
                            placeholder="Seleccionar Depto..."
                            icon="domain" // Icono añadido
                            options={deptsList.map(d => ({ value: d.iIdDepartment, label: d.sDepartment }))} 
                        />
                        {renderError('iIdDepartment')}
                    </div>

                    <div className="group relative z-10">
                        <label className={labelStyle}>Sucursal *</label>
                        <CustomSelect 
                            name="iIdBranch" 
                            value={formData.iIdBranch} 
                            onChange={handleSelectChange} 
                            hasError={errors.iIdBranch}
                            placeholder="Seleccionar Sucursal..."
                            icon="store" // Icono añadido
                            options={branchesList.map(b => ({ value: b.iIdBranch, label: b.sBranch }))} 
                        />
                        {renderError('iIdBranch')}
                    </div>

                </div>
            </div>
            
            {statusMessage && (
                <div className="p-5 rounded-2xl animate-shake flex items-center gap-4 bg-rose-50/80 dark:bg-rose-500/10 text-rose-800 dark:text-rose-200 border-2 border-rose-200/60 backdrop-blur-md shadow-sm">
                    <span className="material-symbols-rounded text-3xl">error_outline</span>
                    <p className="text-base font-medium">{statusMessage.text}</p>
                </div>
            )}

            {/* FOOTER */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-4 pt-8 border-t border-slate-200/60 dark:border-slate-700/50">
                 <button type="button" onClick={() => navigate('/users')} className="w-full sm:w-auto px-8 py-4 text-base font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all active:scale-95">
                    Cancelar
                 </button>
                 <button type="submit" disabled={isSubmitting || isLoadingLists} className="w-full sm:w-auto group flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-500 text-white px-10 py-4 rounded-2xl font-semibold shadow-[0_8px_25px_-8px_rgba(37,99,235,0.6)] hover:shadow-[0_12px_35px_-10px_rgba(37,99,235,0.7)] hover:-translate-y-1 transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:hover:translate-y-0 disabled:shadow-none">
                    {isSubmitting ? (
                        <><span className="material-symbols-rounded animate-spin text-[24px]">progress_activity</span><span>Guardando...</span></>
                    ) : (
                        <><span className="material-symbols-rounded text-[24px] transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-12">person_add</span>Guardar Usuario</>
                    )}
                 </button>
            </div>
          </form>
          )}
        </Card>
      </div>
    </div>
  );
};