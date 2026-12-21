import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
function Login() {
  const { signIn } = useAuth(); const { language, setLanguage, t } = useLanguage(); const navigate = useNavigate();
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(false);
  const handleLogin=async(e:FormEvent)=>{e.preventDefault();setError("");setLoading(true);try{await signIn(email,password);navigate("/");}catch(err){setError(err instanceof Error?err.message:t("Login failed","เข้าสู่ระบบไม่สำเร็จ"));}finally{setLoading(false);}};
  return <div className="gw-auth"><div className="gw-auth-card"><div className="mb-7"><div className="mb-5 flex justify-end"><span className="gw-auth-lang"><button type="button" aria-pressed={language==="th"} onClick={()=>setLanguage("th")}>🇹🇭 TH</button><button type="button" aria-pressed={language==="en"} onClick={()=>setLanguage("en")}>🇬🇧 EN</button></span></div><h1 className="gw-auth-title">Genshin Wish Tracker</h1><p className="gw-auth-sub">{t("Sign in to your account","เข้าสู่ระบบบัญชีของคุณ")}</p></div>
  <form onSubmit={handleLogin} className="space-y-5"><div><label>{t("Email","อีเมล")}</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)}  placeholder={t("Enter your email","กรอกอีเมลของคุณ")} required/></div><div><label>{t("Password","รหัสผ่าน")}</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)}  placeholder={t("Enter your password","กรอกรหัสผ่าน")} required/></div>{error&&<p className="gw-auth-err">{error}</p>}<button type="submit" disabled={loading} className="gw-auth-btn">{loading?t("Signing in...","กำลังเข้าสู่ระบบ..."):t("Login","เข้าสู่ระบบ")}</button></form>
  <p className="mt-6 text-center text-sm" style={{color:"var(--gw-mute)"}}>{t("Don't have an account?","ยังไม่มีบัญชี?")} <Link to="/register" className="gw-auth-link">{t("Register","สมัครสมาชิก")}</Link></p></div></div>;
}
export default Login;
