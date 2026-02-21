import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../services/authService";
import { getRoles } from "../services/roleService"; 

export const Login = () => {
  const navigate = useNavigate();
  
  // 1. VERIFICACIÓN DE SESIÓN
  // Si ya existen token y user, no dejamos entrar al login, mandamos al home.
  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user'); 
    
    if (token && user) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  // Estados
  const [formData, setFormData] = useState({
    email: "",
    password: ""
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errorMessage) setErrorMessage(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      // A) Login
      const result = await loginUser(formData.email, formData.password);
      
      // B) Cargar Roles (Opcional)
      try {
          const rolesDB = await getRoles();
          const rolesMap: Record<string, number> = {};
          rolesDB.forEach((role) => {
            if (role.sRol) rolesMap[role.sRol.toUpperCase()] = role.iIdRol;
          });
          localStorage.setItem('rolesMap', JSON.stringify(rolesMap));
      } catch (err) {
          console.warn("No se cargaron roles extra (no crítico)");
      }

      // --- C) GUARDADO DE SESIÓN ESTANDARIZADO ---
      localStorage.setItem('token', result.sToken);
      
      // GUARDAMOS COMO 'user' (No 'userData')
      localStorage.setItem('user', JSON.stringify(result));
      
      localStorage.setItem('isAuthenticated', 'true');
      // ---------------------------------------------

      // D) Redirigir
      navigate("/", { replace: true }); 

    } catch (error) {
      console.error("Error de login:", error);
      setErrorMessage("Usuario o contraseña incorrectos.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-background text-txt-main font-display overflow-hidden">
      
      {/* SECCIÓN IZQUIERDA */}
      <div className="hidden lg:flex w-1/2 relative items-center justify-center bg-[#0f172a] overflow-hidden">
         <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-primary/40 rounded-full blur-[120px] animate-pulse"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/30 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: "1s" }}></div>
         
         <div className="relative z-10 p-12 flex flex-col gap-6 max-w-lg">
            <div className="w-16 h-16 bg-primary/20 backdrop-blur-md border border-primary/30 rounded-2xl flex items-center justify-center shadow-2xl shadow-primary/20 mb-4">
                <span className="material-symbols-rounded text-4xl text-primary">dns</span>
            </div>
            <h2 className="text-5xl font-bold text-white leading-tight">
               Bienvenido al <br/>
               <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-400">Futuro del Soporte</span>
            </h2>
            <p className="text-slate-400 text-lg leading-relaxed">
               Gestiona tickets y reportes con eficiencia y velocidad.
            </p>
         </div>
      </div>

      {/* SECCIÓN DERECHA */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 relative">
         <div className="w-full max-w-[450px] flex flex-col gap-8 z-10 animate-enter">
            
            <div className="flex flex-col gap-2">
                <h2 className="text-3xl font-bold text-txt-main">Iniciar Sesión</h2>
                <p className="text-txt-muted">Ingresa tus credenciales para acceder.</p>
            </div>

            {errorMessage && (
              <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm flex items-center gap-2 animate-fade-in">
                <span className="material-symbols-rounded text-lg">error</span>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleLogin} className="flex flex-col gap-5">
                <div className="space-y-2 group">
                    <label className="text-xs font-bold text-txt-muted uppercase tracking-wider group-focus-within:text-primary transition-colors">Usuario</label>
                    <div className="relative">
                        <span className="material-symbols-rounded absolute left-4 top-1/2 -translate-y-1/2 text-txt-muted group-focus-within:text-primary transition-colors text-xl">person</span>
                        <input 
                            type="text" 
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            placeholder="Ej: Juan"
                            className="w-full pl-12 pr-4 py-4 bg-card border border-border rounded-xl text-txt-main placeholder:text-txt-muted/50 outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm group-hover:border-slate-400 dark:group-hover:border-slate-600"
                        />
                    </div>
                </div>

                <div className="space-y-2 group">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-bold text-txt-muted uppercase tracking-wider group-focus-within:text-primary transition-colors">Contraseña</label>
                    </div>
                    <div className="relative">
                        <span className="material-symbols-rounded absolute left-4 top-1/2 -translate-y-1/2 text-txt-muted group-focus-within:text-primary transition-colors text-xl">lock</span>
                        <input 
                            type={showPassword ? "text" : "password"} 
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                            placeholder="••••••••"
                            className="w-full pl-12 pr-12 py-4 bg-card border border-border rounded-xl text-txt-main placeholder:text-txt-muted/50 outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm group-hover:border-slate-400 dark:group-hover:border-slate-600"
                        />
                        <button 
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-txt-muted hover:text-txt-main transition-colors p-1 rounded-md hover:bg-background"
                        >
                            <span className="material-symbols-rounded text-xl select-none">
                                {showPassword ? 'visibility_off' : 'visibility'}
                            </span>
                        </button>
                    </div>
                </div>

                <button 
                    disabled={isLoading}
                    className="mt-2 w-full py-4 bg-primary hover:bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {isLoading ? (
                        <>
                            <span className="material-symbols-rounded animate-spin text-xl">progress_activity</span>
                            Validando...
                        </>
                    ) : (
                        <>
                            Ingresar
                            <span className="material-symbols-rounded text-xl">arrow_forward</span>
                        </>
                    )}
                </button>
            </form>
         </div>
      </div>
    </div>
  );
};