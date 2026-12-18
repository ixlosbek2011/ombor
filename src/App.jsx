import { useEffect, useState } from 'react'
import {
  BrowserRouter, Routes, Route, Link, NavLink, Navigate, useNavigate, useParams
} from 'react-router-dom'
import {
  ArrowRight, Atom, Award, BarChart3, Bell, BookOpen, CalendarDays, Calculator,
  ChevronRight, CircleAlert, ClipboardList, Clock3, Cpu, DraftingCompass, Dumbbell, FlaskConical,
  Globe, GraduationCap, Landmark, Languages, LayoutDashboard, Leaf, LogOut, Mail,
  Menu, Music, Newspaper, Palette, Phone, Plus, Ruler, Scale, Search, Settings,
  ShieldCheck, Users, Wrench, X
} from 'lucide-react'
import { api, getCachedSession, logout as logoutApi } from './api'
import './App.css'

function read(key, fallback) {
  const value = localStorage.getItem(key)
  return value ? JSON.parse(value) : fallback
}
function save(key, value) { localStorage.setItem(key, JSON.stringify(value)) }
function getSession() { return getCachedSession() }

function App() {
  const [bootstrap, setBootstrap] = useState({ loading: true, error: '' })
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    const loadData = async (showLoading = false) => {
      if (showLoading) setBootstrap({ loading: true, error: '' })
      try {
        const [subjects, news, lessons] = await Promise.all([
          api.subjects(),
          api.news(),
          api.lessons(),
        ])
        save('sba_subjects', subjects)
        save('sba_news', news)
        save('sba_lessons', lessons)

        const session = getSession()
        if (session) {
          const requests = [api.tests(), api.penalties(), api.dashboard(), api.attendance()]
          const staff = session.rol === 'admin' || session.rol === 'oqituvchi'
          if (staff) requests.push(api.users())
          const [tests, penalties, dashboard, attendance, users] = await Promise.all(requests)
          save('sba_tests', tests)
          save('sba_penalties', penalties)
          save('sba_dashboard', dashboard)
          save('sba_attendance', attendance)
          if (staff) save('sba_users', users.filter(user => user.rol !== 'admin'))
          else localStorage.removeItem('sba_users')
        } else {
          for (const key of ['sba_users', 'sba_tests', 'sba_penalties', 'sba_dashboard']) {
            localStorage.removeItem(key)
          }
        }
        if (active && showLoading) setBootstrap({ loading: false, error: '' })
      } catch (error) {
        if (active) setBootstrap({ loading: false, error: error.message })
      }
    }

    loadData(true)
    const refreshPrivateData = () => {
      for (const key of ['sba_users', 'sba_tests', 'sba_penalties', 'sba_dashboard', 'sba_attendance']) {
        localStorage.removeItem(key)
      }
      loadData()
    }
    window.addEventListener('sba-auth-change', refreshPrivateData)
    return () => {
      active = false
      window.removeEventListener('sba-auth-change', refreshPrivateData)
    }
  }, [retry])

  if (bootstrap.loading) {
    return <main className="auth-page"><div className="auth-card">Ma’lumotlar yuklanmoqda…</div></main>
  }
  if (bootstrap.error) {
    return <main className="auth-page"><div className="auth-card"><div className="form-error">{bootstrap.error}</div><button className="btn btn-primary" onClick={() => setRetry(value => value + 1)}>Qayta urinish</button></div></main>
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicPage><Landing /></PublicPage>} />
        <Route path="/yangiliklar" element={<PublicPage><NewsList /></PublicPage>} />
        <Route path="/yangiliklar/:id" element={<PublicPage><NewsDetail /></PublicPage>} />
        <Route path="/fanlar" element={<PublicPage><SubjectsPage /></PublicPage>} />
        <Route path="/fanlar/:id" element={<PublicPage><SubjectDetail /></PublicPage>} />
        <Route path="/dars-jadvali" element={<PublicPage><PublicSchedule /></PublicPage>} />
        <Route path="/biz-haqimizda" element={<PublicPage><About /></PublicPage>} />
        <Route path="/aloqa" element={<PublicPage><Contact /></PublicPage>} />
        <Route path="/kirish" element={<PublicPage narrow><Login /></PublicPage>} />
        <Route path="/royxatdan-otish" element={<PublicPage narrow><RegisterRole /></PublicPage>} />
        <Route path="/royxatdan-otish/oquvchi" element={<PublicPage narrow><RegisterForm role="oquvchi" /></PublicPage>} />
        <Route path="/royxatdan-otish/oqituvchi" element={<PublicPage narrow><RegisterForm role="oqituvchi" /></PublicPage>} />

        <Route path="/oqituvchi" element={<RoleGuard role="oqituvchi"><Dashboard role="oqituvchi" /></RoleGuard>} />
        <Route path="/oqituvchi/darslar" element={<RoleGuard role="oqituvchi"><TeacherLessons /></RoleGuard>} />
        <Route path="/oqituvchi/jadval" element={<RoleGuard role="oqituvchi"><TeacherSchedule /></RoleGuard>} />
        <Route path="/oqituvchi/testlar" element={<RoleGuard role="oqituvchi"><TeacherTests /></RoleGuard>} />
        <Route path="/oqituvchi/oquvchilar" element={<RoleGuard role="oqituvchi"><TeacherStudents /></RoleGuard>} />
        <Route path="/oqituvchi/jarimalar" element={<RoleGuard role="oqituvchi"><Penalties role="oqituvchi" /></RoleGuard>} />

        <Route path="/oquvchi" element={<RoleGuard role="oquvchi"><Dashboard role="oquvchi" /></RoleGuard>} />
        <Route path="/oquvchi/fanlar" element={<RoleGuard role="oquvchi"><StudentSubjects /></RoleGuard>} />
        <Route path="/oquvchi/jadval" element={<RoleGuard role="oquvchi"><StudentSchedule /></RoleGuard>} />
        <Route path="/oquvchi/testlar" element={<RoleGuard role="oquvchi"><StudentTests /></RoleGuard>} />
        <Route path="/oquvchi/jarimalar" element={<RoleGuard role="oquvchi"><Penalties role="oquvchi" /></RoleGuard>} />

        <Route path="/admin" element={<RoleGuard role="admin"><Admin /></RoleGuard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function PublicPage({ children, narrow=false }) {
  const [, force] = useState(0)
  return <><Header onSessionChange={() => force(n=>n+1)} /><main className={narrow ? 'auth-page' : ''}>{children}</main>{!narrow && <Footer />}</>
}

function Header({ onSessionChange }) {
  const [open,setOpen] = useState(false)
  const navigate = useNavigate()
  const session = getSession()
  const logout = () => { logoutApi(); onSessionChange?.(); navigate('/'); }
  const homeNav = [
    ['/', 'Bosh sahifa'], ['/yangiliklar','Yangiliklar'], ['/fanlar','Fanlar'],
    ['/dars-jadvali','Dars jadvali'], ['/biz-haqimizda','Biz haqimizda'], ['/aloqa','Aloqa']
  ]
  return (
    <header className="header">
      <div className="container nav">
        <Link className="brand" to="/"><span className="brand-mark"><GraduationCap size={22}/></span><span>SBA <b>Tayyorgarlik</b></span></Link>
        <nav className={open ? 'nav-links open' : 'nav-links'}>
          {homeNav.map(([to,label]) => <NavLink key={to} to={to} end={to==='/'} onClick={()=>setOpen(false)}>{label}</NavLink>)}
        </nav>
        <div className="nav-actions">
          {session ? (
            <><div className="header-user"><span>{session.ism?.charAt(0)}{session.familiya?.charAt(0)}</span><b>{session.ism} {session.familiya}</b></div><button className="btn btn-ghost" onClick={logout}><LogOut size={16}/> Chiqish</button></>
          ) : (
            <><Link className="btn btn-ghost" to="/kirish">Kirish</Link><Link className="btn btn-primary" to="/royxatdan-otish">Ro‘yxatdan o‘tish</Link></>
          )}
        </div>
        <button className="menu-btn" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      </div>
    </header>
  )
}

function Landing() {
  const subjects = read('sba_subjects', [])
  const news = read('sba_news', [])
  return <>
    <section className="hero"><div className="container hero-grid"><div className="hero-copy"><div className="eyebrow">Sifatli ta’lim platformasi</div><h1>Bilim sari <span>birga!</span></h1><p>Onlayn darslar, zamonaviy testlar va professional o‘qituvchilar bilan bilimga ishonchli yo‘l oching.</p><div className="hero-actions"><Link className="btn btn-primary btn-large" to="/royxatdan-otish">O‘qishni boshlash <ArrowRight size={18}/></Link><Link className="btn btn-white btn-large" to="/fanlar"><BookOpen size={18}/> Fanlarni ko‘rish</Link></div></div><div className="hero-visual"><div className="shape shape-one"></div><div className="student-card"><div className="portrait"><div className="person-head"></div><div className="person-body"></div><div className="person-arm"></div><div className="book"><span></span><span></span></div></div></div><div className="float-card float-progress"><div className="mini-icon green"><Award size={18}/></div><div><strong>92%</strong><small>O‘quv natijasi</small></div></div><div className="float-card float-lesson"><div className="mini-icon blue"><CalendarDays size={18}/></div><div><strong>Bugungi dars</strong><small>Matematika · 14:00</small></div></div></div></div></section>
    <section className="stats"><div className="container stats-grid"><Stat icon={<Users/>} value="1 500+" label="O‘quvchi"/><Stat icon={<GraduationCap/>} value="48" label="O‘qituvchi"/><Stat icon={<BookOpen/>} value="12" label="Fan"/><Stat icon={<Award/>} value="96%" label="Muvaffaqiyat"/></div></section>
    <section className="section"><div className="container"><Heading kicker="O‘quv yo‘nalishlari" title="Mashhur fanlar" link="/fanlar" /><div className="subject-grid">{subjects.slice(0,4).map(s=><SubjectCard key={s.id} subject={s}/>)}</div></div></section>
    <section className="section news-section"><div className="container"><Heading kicker="Yangiliklar" title="So‘nggi ma’lumotlar" link="/yangiliklar"/><div className="news-grid">{news.slice(0,3).map((n,i)=><article className="news-card" key={n.id}><div className={`news-image news-${i+1}`}><div className={i===0?'paper-plane':i===1?'chart-art':'people-art'}>{i===1&&<><i/><i/><i/><i/></>}{i===2&&<><span/><span/><span/></>}</div></div><div className="news-body"><small>{n.date}</small><h3>{n.title}</h3><p>{n.text}</p><Link to={`/yangiliklar/${n.id}`}>Batafsil <ArrowRight size={15}/></Link></div></article>)}</div></div></section>
  </>
}
function Stat({icon,value,label}) { return <div><span className="stat-icon blue">{icon}</span><div><strong>{value}</strong><small>{label}</small></div></div> }
function Heading({kicker,title,link}) { return <div className="section-heading"><div><span className="section-kicker">{kicker}</span><h2>{title}</h2></div><Link className="link-btn" to={link}>Barchasi <ArrowRight size={17}/></Link></div> }
const subjectArtworks = {
  matematika: Calculator, fizika: Atom, 'ingliz-tili': Languages, 'ozbek-tili': Languages,
  'ona-tili': BookOpen, 'oqish-savodxonligi': BookOpen, adabiyot: BookOpen,
  algebra: Calculator, geometriya: DraftingCompass, 'tabiiy-fanlar': Leaf,
  biologiya: Leaf, kimyo: FlaskConical, geografiya: Globe,
  'ozbekiston-tarixi': Landmark, 'jahon-tarixi': Landmark, tarbiya: BookOpen,
  'davlat-va-huquq-asoslari': Scale, 'iqtisodiy-bilim-asoslari': BarChart3,
  informatika: Cpu, 'rus-tili': Languages, 'qoraqalpoq-tili': Languages,
  'boshqa-chet-tillari': Languages, 'musiqa-madaniyati': Music,
  'tasviriy-sanat': Palette, texnologiya: Wrench, chizmachilik: Ruler,
  'jismoniy-tarbiya': Dumbbell, 'chaqiruvga-qadar-tayyorgarlik': ShieldCheck
}
function SubjectCard({subject}) {
  const Artwork = subjectArtworks[subject.id] || BookOpen
  return <article className="subject-card"><div className="subject-card-art" aria-hidden="true"><Artwork/></div><div className={`subject-icon ${subject.color}`}>{subject.symbol}</div><h3>{subject.name}</h3><p>{subject.count} ta dars</p><Link to={`/fanlar/${subject.id}`}>Ko‘rish <ChevronRight size={16}/></Link></article>
}

function Footer() { return <footer id="footer"><div className="container footer-grid"><div><Link className="brand footer-brand" to="/"><span className="brand-mark"><GraduationCap size={22}/></span><span>SBA <b>Tayyorgarlik</b></span></Link><p>Zamonaviy ta’lim va sifatli natijalar sari birga.</p></div><div><h4>Sahifalar</h4><Link to="/">Bosh sahifa</Link><Link to="/yangiliklar">Yangiliklar</Link><Link to="/fanlar">Fanlar</Link></div><div><h4>Aloqa</h4><p><Phone size={15}/> +998 90 123 45 67</p><p><Mail size={15}/> info@sba.uz</p></div><div><h4>Ijtimoiy tarmoqlar</h4><div className="socials"><button>in</button><button>tg</button><button>ig</button></div></div></div><div className="container copyright">© 2025 SBA Tayyorgarlik. Barcha huquqlar himoyalangan.</div></footer> }

function NewsList(){ const news=read('sba_news',[]); return <section className="page-section"><div className="container"><PageTitle title="Yangiliklar" text="Platformadagi so‘nggi xabarlar"/><div className="news-grid">{news.map((n,i)=><article className="news-card" key={n.id}><div className={`news-image news-${i%3+1}`}></div><div className="news-body"><small>{n.date}</small><h3>{n.title}</h3><p>{n.text}</p><Link to={`/yangiliklar/${n.id}`}>Batafsil <ArrowRight size={15}/></Link></div></article>)}</div></div></section>}
function NewsDetail(){ const {id}=useParams(); const item=read('sba_news',[]).find(n=>String(n.id)===id); if(!item)return <NotFound/>; return <section className="page-section"><div className="container detail-page"><Link className="back-link" to="/yangiliklar">← Barcha yangiliklar</Link><small>{item.date}</small><h1>{item.title}</h1><p>{item.body}</p></div></section>}
function SubjectsPage(){ const subjects=read('sba_subjects',[]); return <section className="page-section"><div className="container"><PageTitle title="Fanlar" text="Umumta’lim maktablari fanlari; ro‘yxat sinf va ta’lim tiliga qarab farq qilishi mumkin."/><div className="subject-grid">{subjects.map(s=><SubjectCard key={s.id} subject={s}/>)}</div></div></section>}
function SubjectDetail(){ const {id}=useParams(); const subject=read('sba_subjects',[]).find(s=>s.id===id); if(!subject)return <NotFound/>; return <section className="page-section"><div className="container detail-page"><Link className="back-link" to="/fanlar">← Barcha fanlar</Link><div className={`subject-icon ${subject.color}`}>{subject.symbol}</div><h1>{subject.name}</h1><p>{subject.description}</p><div className="detail-box"><strong>{subject.count}</strong><span>ta dars</span></div></div></section>}
function PageTitle({title,text}) { return <div className="page-title"><span>Ta’lim platformasi</span><h1>{title}</h1><p>{text}</p></div> }
function NotFound(){ return <section className="page-section"><div className="container"><h1>Sahifa topilmadi</h1><Link to="/">Bosh sahifaga qaytish</Link></div></section>}

function PublicSchedule(){ return <section className="page-section"><div className="container"><PageTitle title="Dars jadvali" text="Haftalik o‘quv darslari"/><ScheduleTable editable={false}/></div></section>}
function About(){ return <section className="page-section"><div className="container detail-page"><PageTitle title="Biz haqimizda" text="SBA Tayyorgarlik — zamonaviy ta’lim platformasi"/><p>Biz o‘quvchilar va o‘qituvchilarni yagona raqamli ta’lim muhitida birlashtiramiz. Platformada dars jadvali, testlar, natijalar va jarima tizimi samarali boshqariladi.</p></div></section>}
function Contact(){ return <section className="page-section"><div className="container detail-page"><PageTitle title="Aloqa" text="Savollaringiz bo‘yicha bog‘laning"/><div className="contact-grid"><div><Phone/> <b>+998 90 123 45 67</b></div><div><Mail/> <b>info@sba.uz</b></div></div></div></section>}

function RegisterRole() {
  return <div className="auth-card"><div className="auth-head"><div className="brand-mark"><GraduationCap size={24}/></div><h1>Ro‘yxatdan o‘tish</h1><p>Qaysi rol bilan davom etasiz?</p></div><div className="role-select-large"><Link to="/royxatdan-otish/oquvchi"><GraduationCap/><b>O‘quvchi</b><span>Darslar va testlar bilan ishlash</span><ChevronRight/></Link><Link to="/royxatdan-otish/oqituvchi"><Users/><b>O‘qituvchi</b><span>Darslar va o‘quvchilarni boshqarish</span><ChevronRight/></Link></div><p className="auth-switch">Hisobingiz bormi? <Link to="/kirish">Kirish</Link></p></div>
}

function RegisterForm({role}) {
  const navigate=useNavigate()
  const [form,setForm]=useState({ism:'',familiya:'',email:'',telefon:'',parol:'',tasdiq:'',guruh:'',fanlar:[],tajriba:'',fan:''})
  const [error,setError]=useState('')
  const [pending,setPending]=useState(false)
  const [submitting,setSubmitting]=useState(false)
  const update=e=>setForm({...form,[e.target.name]:e.target.value})
  const submit=async e=>{
    e.preventDefault()
    setError('')
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Email manzili noto‘g‘ri formatda.')
    if(form.parol.length<6) return setError('Parol kamida 6 belgidan iborat bo‘lishi kerak.')
    if(form.parol!==form.tasdiq) return setError('Parollar bir xil emas.')
    setSubmitting(true)
    try {
      const result=await api.register({
        ism:form.ism.trim(),
        familiya:form.familiya.trim(),
        email:form.email.trim().toLowerCase(),
        telefon:form.telefon.trim(),
        parol:form.parol,
        rol:role,
        guruh:form.guruh,
        fanlar:role==='oquvchi'?form.fanlar:[],
        fan:role==='oqituvchi'?form.fan:'',
        tajriba:form.tajriba?Number(form.tajriba):null,
      })
      if(result.pending){ setPending(true); return }
      navigate('/oquvchi')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }
  if(pending) return <div className="auth-card waiting-card"><div className="waiting-icon"><ShieldCheck/></div><h1>Ro‘yxatdan o‘tish yuborildi</h1><p>Hisobingiz administrator tasdig‘ini kutmoqda.</p><span>Holat: <b>Kutilmoqda</b></span><Link className="btn btn-primary" to="/kirish">Kirish sahifasi</Link></div>
  const subjects=read('sba_subjects',[])
  return <div className="auth-card register-card"><div className="auth-head"><div className="brand-mark"><GraduationCap size={24}/></div><h1>{role==='oquvchi'?'O‘quvchi ro‘yxatdan o‘tishi':'O‘qituvchi ro‘yxatdan o‘tishi'}</h1></div>{error&&<div className="form-error"><CircleAlert size={16}/>{error}</div>}<form onSubmit={submit} className="auth-form"><div className="form-grid"><label>Ism<input name="ism" value={form.ism} onChange={update} required/></label><label>Familiya<input name="familiya" value={form.familiya} onChange={update} required/></label></div><label>Email<input name="email" type="email" value={form.email} onChange={update} required/></label><label>Telefon<input name="telefon" value={form.telefon} onChange={update} required/></label><div className="form-grid"><label>Parol<input name="parol" type="password" value={form.parol} onChange={update} required/></label><label>Parolni tasdiqlash<input name="tasdiq" type="password" value={form.tasdiq} onChange={update} required/></label></div>{role==='oquvchi'?<><label>Guruh/sinf<input name="guruh" value={form.guruh} onChange={update} placeholder="Masalan: 10-A"/></label><label>Fanlar<select multiple value={form.fanlar} onChange={e=>setForm({...form,fanlar:[...e.target.selectedOptions].map(o=>o.value)})}>{subjects.map(s=><option key={s.id} value={s.name}>{s.name}</option>)}</select></label></>:<><label>Qaysi fanni o‘qitasiz?<select name="fan" value={form.fan} onChange={update}><option value="">Tanlang</option>{subjects.map(s=><option key={s.id}>{s.name}</option>)}</select></label><label>Tajribangiz (yil)<input name="tajriba" type="number" value={form.tajriba} onChange={update}/></label></>}<button className="btn btn-primary auth-submit" disabled={submitting}>{submitting?'Yuborilmoqda…':'Ro‘yxatdan o‘tish'} <ArrowRight size={17}/></button></form></div>
}

function Login(){
  const navigate=useNavigate(); const [form,setForm]=useState({email:'',parol:'',remember:false}); const [error,setError]=useState('')
  const submit=async e=>{
    e.preventDefault(); setError('')
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Email manzili noto‘g‘ri formatda.')
    try {
      const user=await api.login({email:form.email.trim().toLowerCase(),parol:form.parol})
      navigate(user.rol==='admin'?'/admin':user.rol==='oqituvchi'?'/oqituvchi':'/oquvchi')
    } catch (requestError) {
      setError(requestError.message)
    }
  }
  return <div className="auth-card login-card"><div className="auth-head"><div className="brand-mark"><GraduationCap size={24}/></div><h1>Xush kelibsiz!</h1><p>Shaxsiy kabinetingizga kiring</p></div>{error&&<div className="form-error"><CircleAlert size={16}/>{error}</div>}<form onSubmit={submit} className="auth-form"><label>Email<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/></label><label>Parol<input type="password" value={form.parol} onChange={e=>setForm({...form,parol:e.target.value})} required/></label><div className="form-options"><label><input type="checkbox" checked={form.remember} onChange={e=>setForm({...form,remember:e.target.checked})}/> Parolni eslab qolish</label></div><button className="btn btn-primary auth-submit">Kirish <ArrowRight size={17}/></button></form><p className="auth-switch">Hisobingiz yo‘qmi? <Link to="/royxatdan-otish">Ro‘yxatdan o‘tish</Link></p></div>
}

function RoleGuard({role,children}) {
  const session=getSession()
  if(!session) return <Navigate to="/kirish" replace/>
  if(session.rol!==role) return <Navigate to={session.rol==='admin'?'/admin':session.rol==='oqituvchi'?'/oqituvchi':'/oquvchi'} replace/>
  return <DashboardLayout role={role}>{children}</DashboardLayout>
}

function DashboardLayout({role,children}) {
  const [open,setOpen]=useState(false); const navigate=useNavigate(); const session=getSession()
  const teacher=role==='oqituvchi'; const admin=role==='admin'
  const nav=admin?[['/admin','Boshqaruv','dashboard'],['/admin','Foydalanuvchilar','users'],['/admin','Fanlar','subjects'],['/admin','Yangiliklar','news']]:teacher?[['/oqituvchi','Boshqaruv','dashboard'],['/oqituvchi/darslar','Darslar','lessons'],['/oqituvchi/jadval','Dars jadvali','calendar'],['/oqituvchi/testlar','Testlar','tests'],['/oqituvchi/oquvchilar','O‘quvchilar','users'],['/oqituvchi/jarimalar','Jarimalar','penalties']]:[['/oquvchi','Boshqaruv','dashboard'],['/oquvchi/fanlar','Mening fanlarim','subjects'],['/oquvchi/jadval','Dars jadvali','calendar'],['/oquvchi/testlar','Testlar','tests'],['/oquvchi/jarimalar','Jarimalarim','penalties']]
  const logout=()=>{logoutApi();navigate('/')}
  return <div className="dashboard"><aside className={open?'sidebar open':'sidebar'}><Link className="brand dashboard-brand" to="/"><span className="brand-mark"><GraduationCap size={21}/></span><span>SBA <b>Tayyorgarlik</b></span></Link><nav className="side-nav">{nav.map(([to,label,id])=><NavLink key={label+to} to={to} end={to===('/'+role)||to==='admin'} onClick={()=>setOpen(false)}>{iconFor(id)}<span>{label}</span></NavLink>)}</nav><button className="side-logout" onClick={logout}><LogOut/> <span>Chiqish</span></button></aside><div className="dashboard-main"><header className="dash-header"><button className="menu-btn dash-menu" onClick={()=>setOpen(!open)}><Menu/></button><div className="search"><Search size={18}/><input placeholder="Qidirish..."/></div><div className="dash-actions"><button className="notify"><Bell/><span/></button><div className="user"><div className="avatar">{session.ism?.charAt(0)}{session.familiya?.charAt(0)}</div><div><strong>{session.ism} {session.familiya}</strong><small>{admin?'Admin':teacher?'O‘qituvchi':'O‘quvchi'}</small></div></div></div></header><main className="dash-content">{children}</main></div></div>
}
function iconFor(id){const map={dashboard:<LayoutDashboard/>,lessons:<Clock3/>,calendar:<CalendarDays/>,tests:<BookOpen/>,users:<Users/>,subjects:<BookOpen/>,penalties:<CircleAlert/>,news:<Newspaper/>};return map[id]||<LayoutDashboard/>}

function Dashboard({role}) {
  const session=getSession()
  const isTeacher=role==='oqituvchi'
  const stats=read('sba_dashboard',{})
  const cards=isTeacher?[
    ['Mening darslarim',stats.lesson_count||0,CalendarDays,'blue'],
    ['O‘quvchilar',stats.student_count||0,Users,'green'],
    ['O‘rtacha natija',`${stats.average_score||0}%`,BarChart3,'purple'],
    ['Jarimalar',stats.penalty_count||0,CircleAlert,'orange'],
  ]:[
    ['Bugungi darslar',stats.lesson_count||0,CalendarDays,'blue'],
    ['Mening fanlarim',stats.subject_count||0,BookOpen,'green'],
    ['O‘rtacha natija',`${stats.average_score||0}%`,Award,'purple'],
    ['Jarimalar',stats.penalty_count||0,CircleAlert,'orange'],
  ]
  return <><Welcome title={`Xush kelibsiz, ${session.ism}!`}/><div className="metric-grid">{cards.map(([label,value,Icon,color])=><div className="metric-card" key={label}><div className={`metric-icon ${color}`}><Icon/></div><div><p>{label}</p><strong>{value}</strong></div></div>)}</div><div className="dashboard-grid"><div className="panel"><div className="panel-head"><div><h3>Yaqin darslar</h3><p>Dars jadvalidan</p></div></div><ScheduleRows/></div><div className="panel progress-panel"><div className="panel-head"><div><h3>O‘quv natijasi</h3><p>Testlar bo‘yicha</p></div></div><div className="donut-wrap"><div className="donut"><div><strong>{stats.average_score||0}%</strong><small>O‘rtacha</small></div></div></div></div></div></>
}
function Welcome({title}) { return <div className="welcome-row"><div><p>SBA ta’lim platformasi</p><h1>{title}</h1></div></div> }
function ScheduleRows(){ const lessons=read('sba_lessons',[]).slice(0,3); return <div className="lesson-list">{lessons.length?lessons.map((r,i)=><div className="lesson-row" key={r.id}><div className={`lesson-dot dot-${i%3}`}><BookOpen size={17}/></div><div><strong>{r.fan}</strong><small>{r.mavzu}</small></div><time>{r.vaqt}</time></div>):<div className="empty-state">Hozircha darslar belgilanmagan.</div>}</div> }

function ScheduleTable({editable=false,onEdit}) {
  const stored=read('sba_lessons',[])
  return <div className="panel schedule-table"><div className="table-row table-head"><span>Fan</span><span>Mavzu</span><span>Sana va vaqt</span><span>Holat</span>{editable&&<span>Amal</span>}</div>{stored.length?stored.map(r=><div className="table-row" key={r.id}><span><i className="table-avatar">{r.fan?.charAt(0)}</i><b>{r.fan}</b></span><span>{r.mavzu}</span><span>{r.sana} · {r.vaqt}</span><span><em className="status done">Faol</em></span>{editable&&<button onClick={()=>onEdit?.(r)}><Settings size={16}/></button>}</div>):<div className="empty-state">Hozircha darslar yo‘q.</div>}</div>
}

function TeacherLessons(){
  const [form,setForm]=useState({fan:'',mavzu:'',sana:'',vaqt:'',davomiylik:'45',tur:'Onlayn',tavsif:''}); const [saved,setSaved]=useState(false); const [error,setError]=useState(''); const [submitting,setSubmitting]=useState(false); const navigate=useNavigate()
  const update=e=>setForm({...form,[e.target.name]:e.target.value})
  const submit=async e=>{e.preventDefault();setError('');setSubmitting(true);try{const lesson=await api.createLesson({...form,davomiylik:Number(form.davomiylik)});save('sba_lessons',[...read('sba_lessons',[]),lesson]);setSaved(true);setTimeout(()=>navigate('/oqituvchi/jadval'),500)}catch(requestError){setError(requestError.message)}finally{setSubmitting(false)}}
  const subjects=read('sba_subjects',[])
  return <><Welcome title="Yangi dars belgilash"/><div className="panel form-panel"><form onSubmit={submit} className="lesson-form">{error&&<div className="form-error">{error}</div>}{saved&&<div className="form-success"><CircleAlert size={16}/> Dars jadvalga qo‘shildi.</div>}<div className="form-grid"><label>Fan<select name="fan" value={form.fan} onChange={update} required><option value="">Tanlang</option>{subjects.map(s=><option key={s.id}>{s.name}</option>)}</select></label><label>Dars mavzusi<input name="mavzu" value={form.mavzu} onChange={update} required/></label></div><div className="form-grid"><label>Sana<input name="sana" type="date" value={form.sana} onChange={update} required/></label><label>Boshlanish vaqti<input name="vaqt" type="time" value={form.vaqt} onChange={update} required/></label></div><div className="form-grid"><label>Davomiylik (daqiqa)<input name="davomiylik" type="number" value={form.davomiylik} onChange={update}/></label><label>Dars turi<select name="tur" value={form.tur} onChange={update}><option>Onlayn</option><option>Ofline</option></select></label></div><label>Tavsif<textarea name="tavsif" value={form.tavsif} onChange={update}/></label><button className="btn btn-primary" disabled={submitting}><Plus size={16}/> {submitting?'Saqlanmoqda…':'Darsni saqlash'}</button></form></div></>
}
function TeacherSchedule(){ return <><Welcome title="Dars jadvali"/><ScheduleTable editable/></>}

function TeacherTests(){
  const [name,setName]=useState(''); const [question,setQuestion]=useState(''); const [saved,setSaved]=useState(false); const [error,setError]=useState('')
  const submit=async e=>{e.preventDefault();setError('');try{const test=await api.createTest({name,month:'Joriy oy',questions:[{text:question,options:['A','B','C','D'],answer:'A'}]});save('sba_tests',[...read('sba_tests',[]),test]);setSaved(true);setName('');setQuestion('')}catch(requestError){setError(requestError.message)}}
  return <><Welcome title="Oylik testlar"/><div className="panel form-panel"><form onSubmit={submit} className="lesson-form">{error&&<div className="form-error">{error}</div>}{saved&&<div className="form-success">Test saqlandi.</div>}<label>Test nomi<input value={name} onChange={e=>setName(e.target.value)} required placeholder="Dekabr — Matematika testi"/></label><label>Birinchi savol<input value={question} onChange={e=>setQuestion(e.target.value)} required placeholder="Savol matni"/></label><button className="btn btn-primary"><Plus size={16}/> Test qo‘shish</button></form></div></>
}
function TeacherStudents(){ const users=read('sba_users',[]).filter(u=>u.rol==='oquvchi'); return <><Welcome title="O‘quvchilar"/>{users.length?<DataTable rows={users} type="students"/>:<div className="empty-state">O‘quvchilar mavjud emas.</div>}</>}

function StudentSubjects(){ const session=getSession(); const subjects=read('sba_subjects',[]); const mine=subjects.filter(s=>!session.fanlar?.length||session.fanlar.includes(s.name)); return <><Welcome title="Mening fanlarim"/><div className="subject-grid">{mine.map(s=><SubjectCard key={s.id} subject={s}/>)}</div>{!mine.length&&<div className="empty-state">Siz hali fan tanlamagansiz.</div>}</>}
function StudentSchedule(){
  const [error,setError]=useState('')
  const [saving,setSaving]=useState(null)
  const [attendance,setAttendance]=useState(()=>read('sba_attendance',[]))
  const addAttendance=async(lesson,status)=>{
    setError('');setSaving(lesson.id)
    try { const record=await api.createAttendance(lesson.id,status,lesson.sana);const next=[...attendance,record];setAttendance(next);save('sba_attendance',next) }
    catch(requestError){setError(requestError.message)}
    finally {setSaving(null)}
  }
  const rows=read('sba_lessons',[])
  return <><Welcome title="Dars jadvali"/>{error&&<div className="form-error">{error}</div>}<div className="panel schedule-table">{rows.length?rows.map(r=>{const record=attendance.find(item=>item.lessonId===r.id);return <div className="table-row" key={r.id}><span><i className="table-avatar">{r.fan?.charAt(0)}</i><b>{r.fan}</b></span><span>{r.mavzu}</span><span>{r.sana} · {r.vaqt}</span><span>{record?<em className={record.status==='Bajarildi'?'status done':'status'}>{record.status}</em>:<><button className="tiny-btn" disabled={saving===r.id} onClick={()=>addAttendance(r,'Bajarildi')}>Bajarildi</button><button className="tiny-btn danger" disabled={saving===r.id} onClick={()=>addAttendance(r,'Qoldirildi')}>Qoldirildi</button></>}</span></div>}):<div className="empty-state">Hozircha darslar yo‘q.</div>}</div></>
}
function StudentTests(){
  const [activeTest,setActiveTest]=useState(null)
  const [answers,setAnswers]=useState({})
  const [finished,setFinished]=useState(null)
  const [error,setError]=useState('')
  const [submitting,setSubmitting]=useState(false)
  const stored=read('sba_tests',[])
  const tests=stored
  const start=(test)=>{setActiveTest(test);setAnswers({});setFinished(null)}
  const finish=async()=>{
    if(!activeTest)return
    setError('');setSubmitting(true)
    try { setFinished(await api.submitAttempt(activeTest.id,answers)) }
    catch(requestError){setError(requestError.message)}
    finally {setSubmitting(false)}
  }
  if(activeTest){
    return <><Welcome title={activeTest.name+' testi'}/>{error&&<div className="form-error">{error}</div>}<div className="test-workspace"><div className="test-panel"><div className="test-panel-head"><div><small>Oylik test</small><h2>{activeTest.name}</h2></div><button onClick={()=>setActiveTest(null)}>Yopish</button></div>{finished?<div className="test-result"><div className="result-ring"><strong>{finished.score}%</strong></div><h2>{finished.score>=70?'Ajoyib natija!':'Natija saqlandi'}</h2><p>{finished.correct} ta to‘g‘ri javob, jami {finished.total} ta savol</p><button className="btn btn-primary" onClick={()=>setActiveTest(null)}>Testlar ro‘yxati</button></div>:<div className="test-questions">{activeTest.questions.map((q,i)=><div className="test-question" key={i}><div className="question-number">{i+1}</div><div><h3>{q.text}</h3><div className="answer-options">{q.options.map(option=><label key={option} className={answers[i]===option?'selected':''}><input type="radio" name={'q'+i} checked={answers[i]===option} onChange={()=>setAnswers({...answers,[i]:option})}/><span>{option}</span></label>)}</div></div></div>)}</div>}</div>{!finished&&<aside className="test-side"><div><span>Jarayon</span><strong>{Object.keys(answers).length}/{activeTest.questions.length}</strong></div><div className="test-progress"><i style={{width:`${Object.keys(answers).length/activeTest.questions.length*100}%`}}/></div><button className="btn btn-primary" disabled={submitting||Object.keys(answers).length!==activeTest.questions.length} onClick={finish}>{submitting?'Tekshirilmoqda…':'Natijani ko‘rish'}</button></aside>}</div></>
  }
  const stats=read('sba_dashboard',{})
  return <><Welcome title="Oylik testlar"/><div className="test-summary"><div><span className="summary-icon blue"><ClipboardList size={22}/></span><div><strong>{tests.length}</strong><small>Jami test</small></div></div><div><span className="summary-icon green"><Award size={22}/></span><div><strong>{stats.average_score||0}%</strong><small>O‘rtacha natija</small></div></div><div><span className="summary-icon purple"><Clock3 size={22}/></span><div><strong>—</strong><small>O‘rtacha vaqt</small></div></div></div><div className="test-grid">{tests.map((test,i)=><article className="test-card" key={test.id}><div className={`test-card-icon test-color-${i%3}`}><BookOpen size={20}/></div><div className="test-card-info"><small>{test.month||'Joriy oy'}</small><h3>{test.name}</h3><p>{test.questions?.length||0} ta savol · 20 daqiqa</p></div><div className="test-card-foot"><span><i></i> Tayyor</span><button onClick={()=>start(test)}>Testni boshlash <ChevronRight size={15}/></button></div></article>)}</div>{!tests.length&&<div className="empty-state">Hozircha testlar mavjud emas.</div>}</>
}

function Penalties({role}) {
  const session=getSession(); const [all,setAll]=useState(()=>read('sba_penalties',[])); const rows=role==='oquvchi'?all.filter(p=>p.userId===session.id):all
  const [error,setError]=useState('')
  const toggle=async p=>{setError('');const holat=p.holat==='To‘langan'?'To‘lanmagan':'To‘langan';try{const updated=await api.updatePenaltyStatus(p.id,holat);const next=all.map(item=>item.id===p.id?updated:item);setAll(next);save('sba_penalties',next)}catch(requestError){setError(requestError.message)}}
  return <><Welcome title={role==='oquvchi'?'Jarimalarim':'Jarimalarni boshqarish'} />{error&&<div className="form-error">{error}</div>}<div className="panel data-table"><div className="table-row table-head"><span>O‘quvchi</span><span>Fan / sana</span><span>Miqdor</span><span>Holat</span></div>{rows.length?rows.map(p=><div className="table-row" key={p.id}><span><i className="table-avatar">{p.ism?.charAt(0)}</i><b>{p.ism}</b></span><span>{p.fan} · {p.sana}</span><span>{p.miqdor}</span><span>{role==='oquvchi'?<em className={p.holat==='To‘langan'?'status done':'status'}>{p.holat}</em>:<button onClick={()=>toggle(p)} className={p.holat==='To‘langan'?'status done':'status'}>{p.holat}</button>}</span></div>):<div className="empty-state">Jarimalar mavjud emas.</div>}</div></>
}

function DataTable({rows,type}) {
  return <div className="panel data-table"><div className="table-row table-head"><span>Ism va familiya</span><span>Sinf</span><span>Natija</span><span></span></div>{rows.map((r,i)=><div className="table-row" key={r.id||i}><span><i className="table-avatar">{r.ism?.charAt(0)}</i><b>{r.ism} {r.familiya}</b></span><span>{r.guruh||'10-A'}</span><span><em className="status done">{type==='students'?'88%':'Faol'}</em></span><button><ChevronRight size={17}/></button></div>)}</div>
}

function Admin(){
  const [tab,setTab]=useState('users')
  const [subjectName,setSubjectName]=useState('')
  const [newsTitle,setNewsTitle]=useState('')
  const [error,setError]=useState('')
  const [users,setUsers]=useState(()=>read('sba_users',[]))
  const [subjects,setSubjects]=useState(()=>read('sba_subjects',[]))
  const [news,setNews]=useState(()=>read('sba_news',[]))
  const showError=requestError=>setError(requestError.message)
  const approve=async id=>{setError('');try{const user=await api.approveTeacher(id);const updated=users.map(item=>item.id===id?user:item);setUsers(updated);save('sba_users',updated)}catch(requestError){showError(requestError)}}
  const removeUser=async id=>{setError('');try{await api.deleteUser(id);const updated=users.filter(item=>item.id!==id);setUsers(updated);save('sba_users',updated)}catch(requestError){showError(requestError)}}
  const addSubject=async e=>{e.preventDefault();setError('');try{const subject=await api.createSubject(subjectName);const updated=[...subjects,subject];setSubjects(updated);save('sba_subjects',updated);setSubjectName('')}catch(requestError){showError(requestError)}}
  const removeSubject=async id=>{setError('');try{await api.deleteSubject(id);const updated=subjects.filter(item=>item.id!==id);setSubjects(updated);save('sba_subjects',updated)}catch(requestError){showError(requestError)}}
  const addNews=async e=>{e.preventDefault();setError('');try{const item=await api.createNews(newsTitle);const updated=[item,...news];setNews(updated);save('sba_news',updated);setNewsTitle('')}catch(requestError){showError(requestError)}}
  const removeNews=async id=>{setError('');try{await api.deleteNews(id);const updated=news.filter(item=>item.id!==id);setNews(updated);save('sba_news',updated)}catch(requestError){showError(requestError)}}
  return <><Welcome title="Admin paneli"/><div className="admin-tabs">{[['users','Foydalanuvchilar'],['subjects','Fanlar'],['news','Yangiliklar']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {error&&<div className="form-error">{error}</div>}
  {tab==='users'&&<div className="panel data-table"><div className="table-row table-head"><span>Foydalanuvchi</span><span>Rol</span><span>Holat</span><span>Amal</span></div>{users.length?users.map(u=><div className="table-row" key={u.id}><span><i className="table-avatar">{u.ism?.charAt(0)}</i><b>{u.ism} {u.familiya}</b></span><span>{u.rol==='oqituvchi'?'O‘qituvchi':'O‘quvchi'}</span><span><em className={u.holat==='faol'?'status done':'status'}>{u.holat==='faol'?'Faol':'Kutilmoqda'}</em></span><span className="row-actions">{u.rol==='oqituvchi'&&u.holat==='kutilmoqda'&&<button onClick={()=>approve(u.id)}>Tasdiqlash</button>}<button className="delete-btn" onClick={()=>removeUser(u.id)}>O‘chirish</button></span></div>):<div className="empty-state">Foydalanuvchilar yo‘q.</div>}</div>}
  {tab==='subjects'&&<div className="panel form-panel"><form className="lesson-form inline-form" onSubmit={addSubject}><label>Yangi fan nomi<input value={subjectName} onChange={e=>setSubjectName(e.target.value)} required/></label><button className="btn btn-primary"><Plus size={16}/> Qo‘shish</button></form><div className="data-table">{subjects.map(s=><div className="table-row" key={s.id}><span><b>{s.name}</b></span><span>{s.count} dars</span><span></span><button className="delete-btn" onClick={()=>removeSubject(s.id)}>O‘chirish</button></div>)}</div></div>}
  {tab==='news'&&<div className="panel form-panel"><form className="lesson-form inline-form" onSubmit={addNews}><label>Yangilik sarlavhasi<input value={newsTitle} onChange={e=>setNewsTitle(e.target.value)} required/></label><button className="btn btn-primary"><Plus size={16}/> Qo‘shish</button></form><div className="data-table">{news.map(item=><div className="table-row" key={item.id}><span><b>{item.title}</b></span><span>{item.date}</span><span></span><button className="delete-btn" onClick={()=>removeNews(item.id)}>O‘chirish</button></div>)}</div></div>}
  </>
}

export default App
