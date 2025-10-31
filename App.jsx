
import React, { useEffect, useMemo, useRef, useState } from 'react'

// ---------- Config ----------
const CLUB_JOIN_CODE = "FNF2025" // à changer
const ADMIN_PIN = "9999"         // à changer
const COACH_PIN = "2468"         // à changer

const DISCIPLINES = [
  { id:'muay-thai', name: 'Muay Thaï' },
  { id:'bjj', name: 'Jiu-jitsu brésilien' },
  { id:'mma', name: 'MMA' },
  { id:'girls', name: '100% Girls' },
]

const REQUIRED_DOCS = [
  { key: "dossierInscription", label: "Dossier d'inscription" },
  { key: "reglementSigne",     label: "Règlement intérieur signé" },
  { key: "licenseActive",      label: "Licence active" },
  { key: "certificatMedical",  label: "Certificat médical" },
  { key: "pieceIdentite",      label: "Pièce d'identité" },
]

const LS_KEY = 'acfight_store_v1'
const uuid = () => crypto.randomUUID()

function loadStore(){
  try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null') } catch { return null }
}
function saveStore(data){
  localStorage.setItem(LS_KEY, JSON.stringify(data))
}
function defaultStore(){
  return { members: [], passes: [], logs: [] }
}
function countMissingDocs(member){
  const docs = member?.docs || {}
  return REQUIRED_DOCS.filter(d=> !docs[d.key]).length
}

// ---------- Camera Scanner (BarcodeDetector) ----------
function CameraScanner({ onDetect, facingMode='environment' }){
  const videoRef = useRef(null)
  const [running, setRunning] = useState(false)
  const detectorRef = useRef(null)
  const loopRef = useRef(null)

  useEffect(()=>{ return ()=> stop() }, [])

  const start = async () => {
    try{
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode }})
      if (videoRef.current){
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      if ('BarcodeDetector' in window && !detectorRef.current){
        detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code'] })
      }
      setRunning(true)
      tick()
    }catch(e){
      alert('Caméra indisponible: ' + (e?.message||e))
    }
  }
  const stop = () => {
    setRunning(false)
    if (loopRef.current){ cancelAnimationFrame(loopRef.current); loopRef.current=null }
    const v = videoRef.current
    if (v && v.srcObject){ v.srcObject.getTracks().forEach(t=>t.stop()); v.srcObject=null }
  }
  const tick = async () => {
    if (!running) return
    if (detectorRef.current && videoRef.current && !videoRef.current.paused){
      try{
        const codes = await detectorRef.current.detect(videoRef.current)
        if (codes && codes.length){
          const val = codes[0].rawValue || ''
          stop()
          onDetect && onDetect(val)
          return
        }
      }catch{}
    }
    loopRef.current = requestAnimationFrame(tick)
  }

  return (
    <div className="card">
      <div className="row">
        {!running
          ? <button className="button gold" onClick={start}>Activer caméra</button>
          : <button className="button" onClick={stop}>Arrêter</button>}
        {'BarcodeDetector' in window
          ? <span className="badge gold">Détection QR</span>
          : <span className="badge red">Scanner non supporté (iOS Safari)</span>}
      </div>
      <div style={{marginTop: 8}}>
        <video ref={videoRef} playsInline muted className="w-full" style={{width:'100%', aspectRatio:'16/9'}} />
      </div>
      {running && <p className="small">Place un QR devant la caméra…</p>}
    </div>
  )
}

// ---------- App ----------
export default function App(){
  const [store, setStore] = useState(()=> loadStore() || defaultStore())
  const [role, setRole] = useState('admin') // 'admin' | 'coach'
  const [loginOpen, setLoginOpen] = useState(false)

  useEffect(()=> saveStore(store), [store])

  const [tab, setTab] = useState('members')
  useEffect(()=>{
    if (role === 'coach' && tab !== 'coach') setTab('coach')
  }, [role, tab])

  return (
    <div className="container">
      <header className="header">
        <div className="brand">
          <div className="logo">ACF</div>
          <div>
            <div style={{fontWeight:800}}>ACFIGHT APP</div>
            <div className="small">Gestion accès • Muay Thaï • BJJ • MMA • 100% Girls</div>
          </div>
        </div>
        <div className="row" style={{alignItems:'center'}}>
          <span className={`badge ${role==='admin'?'gold':''}`}>{role === 'admin' ? 'Admin' : 'Coach'}</span>
          <button className="button" onClick={()=> setLoginOpen(true)}>Se connecter</button>
        </div>
      </header>

      <hr className="sep" />

      <nav className="tabs">
        {role==='admin' ? (<>
          <Tab label="Adhérents" value="members" tab={tab} setTab={setTab} />
          <Tab label="Autorisations" value="passes" tab={tab} setTab={setTab} />
          <Tab label="Check‑in" value="checkin" tab={tab} setTab={setTab} />
          <Tab label="Mode Coach" value="coach" tab={tab} setTab={setTab} />
          <Tab label="Rapports" value="reports" tab={tab} setTab={setTab} />
        </>) : (<>
          <Tab label="Mode Coach" value="coach" tab={tab} setTab={setTab} />
        </>)}
      </nav>

      <main style={{marginTop:16}}>
        {tab==='members' && <MembersTab store={store} setStore={setStore} />}
        {tab==='passes' && <PassesTab store={store} setStore={setStore} />}
        {tab==='checkin' && <CheckinTab store={store} setStore={setStore} />}
        {tab==='coach' && <CoachTab store={store} setStore={setStore} />}
        {tab==='reports' && <ReportsTab store={store} />}
      </main>

      {loginOpen && <LoginModal onClose={()=>setLoginOpen(false)} onLogin={(r)=>{ setRole(r); setLoginOpen(false); }} />}
    </div>
  )
}

function Tab({label, value, tab, setTab}){
  return <button className={`tab ${tab===value?'active':''}`} onClick={()=>setTab(value)}>{label}</button>
}

function LoginModal({ onClose, onLogin }){
  const [choice, setChoice] = useState('coach')
  const [pin, setPin] = useState('')

  const submit = () => {
    if (choice==='admin' && pin===ADMIN_PIN) return onLogin('admin')
    if (choice==='coach' && pin===COACH_PIN) return onLogin('coach')
    alert('PIN incorrect')
  }

  return (
    <div style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', padding:20, zIndex:50}}>
      <div className="card" style={{width:420, maxWidth:'100%'}}>
        <div className="section-title">Connexion</div>
        <div className="row">
          <select className="input" value={choice} onChange={e=>setChoice(e.target.value)}>
            <option value="coach">Coach</option>
            <option value="admin">Admin</option>
          </select>
          <input className="input" type="password" placeholder="PIN" value={pin} onChange={e=>setPin(e.target.value)} />
        </div>
        <div className="row" style={{justifyContent:'flex-end'}}>
          <button className="button" onClick={onClose}>Annuler</button>
          <button className="button gold" onClick={submit}>Valider</button>
        </div>
      </div>
    </div>
  )
}

// ---------- Members ----------
function MembersTab({ store, setStore }){
  const [firstName, setFirst] = useState('')
  const [lastName, setLast] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [disciplines, setDisciplines] = useState([])
  const [docs, setDocs] = useState({ dossierInscription:false, reglementSigne:false, licenseActive:false, certificatMedical:false, pieceIdentite:false })

  const add = () => {
    if (!firstName || !lastName) return alert('Prénom/Nom requis')
    const m = { id: uuid(), firstName, lastName, email, phone, disciplines, docs }
    setStore({...store, members: [m, ...store.members]})
    setFirst(''); setLast(''); setEmail(''); setPhone(''); setDisciplines([]); setDocs({ dossierInscription:false, reglementSigne:false, licenseActive:false, certificatMedical:false, pieceIdentite:false })
  }

  return (
    <div className="row">
      <div className="col card">
        <div className="section-title">Ajouter un adhérent</div>
        <div className="row">
          <input className="input" placeholder="Prénom" value={firstName} onChange={e=>setFirst(e.target.value)} />
          <input className="input" placeholder="Nom" value={lastName} onChange={e=>setLast(e.target.value)} />
        </div>
        <div className="row">
          <input className="input" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
          <input className="input" placeholder="Téléphone" value={phone} onChange={e=>setPhone(e.target.value)} />
        </div>
        <div className="section-title">Disciplines</div>
        <div className="row">
          {DISCIPLINES.map(d=>(
            <label key={d.id} className="badge">
              <input type="checkbox" checked={disciplines.includes(d.id)} onChange={()=>{
                setDisciplines(prev => prev.includes(d.id) ? prev.filter(x=>x!==d.id) : [...prev, d.id])
              }} />
              {d.name}
            </label>
          ))}
        </div>
        <div className="section-title">Documents obligatoires</div>
        <div className="list">
          {REQUIRED_DOCS.map(doc=>(
            <label key={doc.key} className="row" style={{alignItems:'center'}}>
              <input type="checkbox" checked={!!docs[doc.key]} onChange={()=> setDocs(s=>({...s, [doc.key]: !s[doc.key]}))} />
              <span>{doc.label}</span>
            </label>
          ))}
        </div>
        <div className="row" style={{justifyContent:'flex-end'}}>
          <button className="button gold" onClick={add}>Ajouter</button>
        </div>
      </div>

      <div className="col card">
        <div className="section-title">Adhérents ({store.members.length})</div>
        <div className="list">
          {store.members.map(m=>(
            <div key={m.id} className="item">
              <div>
                <div style={{fontWeight:700}}>{m.firstName} {m.lastName}</div>
                <div className="small">{m.email||'—'} • {m.phone||'—'}</div>
                <div className="small">{(m.disciplines||[]).map(id=> DISCIPLINES.find(x=>x.id===id)?.name).filter(Boolean).join(' • ')||'—'}</div>
                {countMissingDocs(m) > 0
                  ? <span className="badge red">Docs manquants : {countMissingDocs(m)}</span>
                  : <span className="badge green">Documents à jour</span>}
              </div>
              <div className="row">
                <CopyQrButton member={m} />
                <button className="button outline" onClick={()=>{
                  if (!confirm('Supprimer cet adhérent ?')) return
                  setStore({...store, members: store.members.filter(x=>x.id!==m.id), passes: store.passes.filter(p=>p.memberId!==m.id)})
                }}>Supprimer</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function CopyQrButton({ member }){
  const qrPayload = JSON.stringify({ memberId: member.id })
  const copy = async () => {
    try{
      await navigator.clipboard.writeText(qrPayload)
      alert('QR (JSON) copié dans le presse-papiers')
    }catch{
      alert(qrPayload)
    }
  }
  return <button className="button" onClick={copy}>Copier QR (JSON)</button>
}

// ---------- Passes ----------
function PassesTab({ store, setStore }){
  const [memberId, setMemberId] = useState('')
  const [discipline, setDiscipline] = useState('muay-thai')
  const [type, setType] = useState('unlimited') // 'unlimited' | 'credits'
  const [credits, setCredits] = useState(10)
  const [days, setDays] = useState(30)

  const add = () => {
    if (!memberId) return alert('Choisis un adhérent')
    const validUntil = new Date(Date.now() + days*24*3600*1000).toISOString()
    const pass = { id: uuid(), memberId, discipline, type, credits: type==='credits'? Number(credits): null, validUntil }
    setStore({...store, passes: [pass, ...store.passes]})
  }

  return (
    <div className="row">
      <div className="col card">
        <div className="section-title">Créer une autorisation</div>
        <div className="row">
          <select className="input" value={memberId} onChange={e=>setMemberId(e.target.value)}>
            <option value="">— Adhérent —</option>
            {store.members.map(m=> <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}
          </select>
          <select className="input" value={discipline} onChange={e=>setDiscipline(e.target.value)}>
            {DISCIPLINES.map(d=> <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="row">
          <select className="input" value={type} onChange={e=>setType(e.target.value)}>
            <option value="unlimited">Illimité</option>
            <option value="credits">Crédits</option>
          </select>
          {type==='credits' && <input className="input" type="number" min="1" value={credits} onChange={e=>setCredits(e.target.value)} placeholder="Crédits" />}
          <input className="input" type="number" min="1" value={days} onChange={e=>setDays(e.target.value)} placeholder="Durée (jours)" />
        </div>
        <div className="row" style={{justifyContent:'flex-end'}}>
          <button className="button gold" onClick={add}>Créer</button>
        </div>
      </div>

      <div className="col card">
        <div className="section-title">Autorisations actives</div>
        <table className="table">
          <thead><tr><th>Adhérent</th><th>Discipline</th><th>Type</th><th>Valide jusqu'au</th><th></th></tr></thead>
          <tbody>
            {store.passes.map(p=>{
              const m = store.members.find(x=>x.id===p.memberId)
              const disc = DISCIPLINES.find(d=>d.id===p.discipline)?.name
              return (
                <tr key={p.id}>
                  <td>{m ? `${m.firstName} ${m.lastName}` : p.memberId}</td>
                  <td>{disc}</td>
                  <td>{p.type==='credits' ? `Crédits (${p.credits})` : 'Illimité'}</td>
                  <td>{new Date(p.validUntil).toLocaleDateString()}</td>
                  <td><button className="button outline" onClick={()=> setStore({...store, passes: store.passes.filter(x=>x.id!==p.id)})}>Supprimer</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---------- Check-in (admin manual) ----------
function CheckinTab({ store, setStore }){
  const [memberId, setMemberId] = useState('')
  const [discipline, setDiscipline] = useState('muay-thai')
  const [session, setSession] = useState('')

  const check = () => {
    const member = store.members.find(m=>m.id===memberId)
    if (!member) return alert('Adhérent introuvable')
    const now = new Date()
    const pass = store.passes.find(p=> p.memberId===member.id && p.discipline===discipline && new Date(p.validUntil)>now)
    if (!pass) return alert('Pas d’autorisation active')
    if (countMissingDocs(member)>0) alert('ALERTE: documents manquants')
    const log = { id: uuid(), ts: new Date().toISOString(), memberId: member.id, discipline, session: session||undefined }
    const next = {...store, logs: [log, ...store.logs]}
    if (pass.type==='credits' && pass.credits>0){
      const updated = next.passes.map(x=> x.id===pass.id ? {...x, credits: x.credits-1} : x)
      next.passes = updated
    }
    setStore(next)
    alert('Check-in OK')
  }

  return (
    <div className="card">
      <div className="section-title">Check‑in manuel (admin)</div>
      <div className="row">
        <select className="input" value={memberId} onChange={e=>setMemberId(e.target.value)}>
          <option value="">— Adhérent —</option>
          {store.members.map(m=> <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}
        </select>
        <select className="input" value={discipline} onChange={e=>setDiscipline(e.target.value)}>
          {DISCIPLINES.map(d=> <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input className="input" placeholder="Nom de session (option)" value={session} onChange={e=>setSession(e.target.value)} />
      </div>
      <div className="row" style={{justifyContent:'flex-end'}}>
        <button className="button gold" onClick={check}>Valider</button>
      </div>
    </div>
  )
}

// ---------- Coach Mode ----------
function CoachTab({ store, setStore }){
  const [discipline, setDiscipline] = useState('muay-thai')
  const [session, setSession] = useState('')
  const [scanData, setScanData] = useState('')
  const [errors, setErrors] = useState([])

  const handleScan = () => {
    let payload = null
    try { payload = JSON.parse(scanData) } catch {}
    const memberId = payload?.memberId || scanData
    const member = store.members.find(m=>m.id===memberId)
    if (!member) { pushErr('Adhérent introuvable'); return }
    const now = new Date()
    const pass = store.passes.find(p=> p.memberId===member.id && p.discipline===discipline && new Date(p.validUntil)>now)
    if (!pass){ pushErr(`Pas d'autorisation active (${discipline}) pour ${member.firstName} ${member.lastName}`); return }
    const missing = countMissingDocs(member)
    if (missing>0) pushErr(`ALERTE documents manquants (${missing}) pour ${member.firstName} ${member.lastName}`)
    const log = { id: uuid(), ts: new Date().toISOString(), memberId: member.id, discipline, session: session||undefined }
    const next = {...store, logs: [log, ...store.logs]}
    if (pass.type==='credits' && pass.credits>0){
      const updated = next.passes.map(x=> x.id===pass.id ? {...x, credits: x.credits-1} : x)
      next.passes = updated
    }
    setStore(next)
    setScanData('')
  }

  const pushErr = (msg) => {
    setErrors(e=> [{ msg, ts: new Date().toISOString() }, ...e].slice(0,8))
  }

  return (
    <div className="row">
      <div className="col card">
        <div className="section-title">Paramètres de la session</div>
        <div className="row">
          <select className="input" value={discipline} onChange={e=>setDiscipline(e.target.value)}>
            {DISCIPLINES.map(d=> <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <input className="input" placeholder="Nom de session (option)" value={session} onChange={e=>setSession(e.target.value)} />
        </div>

        <hr className="sep" />

        <div className="section-title">Scanner les QR profils des élèves</div>
        <div className="row">
          <input className="input" placeholder='{"memberId":"…"} ou ID membre' value={scanData} onChange={e=>setScanData(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); handleScan() }}} />
          <button className="button gold" onClick={handleScan}>Valider</button>
        </div>

        <div style={{marginTop:12}}>
          <CameraScanner onDetect={(val)=>{ setScanData(val); setTimeout(handleScan, 50); }} />
        </div>
      </div>

      <div className="col card">
        <div className="section-title">Erreurs & alertes</div>
        <div className="list">
          {errors.length===0 && <div className="small">Aucune alerte</div>}
          {errors.map((e,i)=>(
            <div key={i} className="item"><span>{e.msg}</span><span className="small">{new Date(e.ts).toLocaleTimeString()}</span></div>
          ))}
        </div>

        <hr className="sep" />

        <div className="section-title">Présences aujourd’hui</div>
        <div className="list">
          {store.logs.filter(l=> new Date(l.ts).toDateString()===new Date().toDateString()).map(l=>{
            const m = store.members.find(x=>x.id===l.memberId)
            const disc = DISCIPLINES.find(d=>d.id===l.discipline)?.name
            return <div key={l.id} className="item">
              <div><strong>{m?`${m.firstName} ${m.lastName}`: l.memberId}</strong><div className="small">{disc} • {new Date(l.ts).toLocaleTimeString()}</div></div>
            </div>
          })}
        </div>
      </div>
    </div>
  )
}

// ---------- Reports ----------
function ReportsTab({ store }){
  const [date, setDate] = useState(()=> new Date().toISOString().slice(0,10))
  const [sessionQ, setSessionQ] = useState('')

  const items = store.logs.filter(l => {
    const iso = new Date(l.ts).toISOString().slice(0,10)
    if (iso !== date) return false
    if (sessionQ && !(l.session||'').toLowerCase().includes(sessionQ.toLowerCase())) return false
    return true
  }).map(l => ({
    ...l,
    member: store.members.find(m=>m.id===l.memberId),
    disciplineLabel: DISCIPLINES.find(d=>d.id===l.discipline)?.name
  }))

  const bySession = items.reduce((acc, it)=>{ const k = it.session || '(sans nom)'; (acc[k] ||= []).push(it); return acc }, {})

  const exportCsv = (rows) => {
    const header = ['Horodatage','Discipline','Session','MemberID','Prénom','Nom','DocsManquants']
    const lines = [header.join(',')]
    rows.forEach(r=>{
      const m = r.member || {}
      const missing = countMissingDocs(m)
      lines.push([
        new Date(r.ts).toISOString(),
        `"${r.disciplineLabel||''}"`,
        `"${r.session||''}"`,
        r.memberId,
        `"${m.firstName||''}"`,
        `"${m.lastName||''}"`,
        missing
      ].join(','))
    })
    const blob = new Blob([lines.join('\\n')], { type:'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `presences_${date}${sessionQ?('_'+sessionQ.replace(/\\s+/g,'_')):''}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="card">
      <div className="section-title">Rapports</div>
      <div className="row">
        <div className="col">
          <label className="small">Jour</label>
          <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
        </div>
        <div className="col">
          <label className="small">Session (contient)</label>
          <input className="input" value={sessionQ} onChange={e=>setSessionQ(e.target.value)} placeholder="ex: Débutants 19h" />
        </div>
        <div className="col" style={{display:'flex', alignItems:'flex-end', justifyContent:'flex-end'}}>
          <button className="button gold" onClick={()=>exportCsv(items)}>Exporter CSV</button>
        </div>
      </div>

      {Object.keys(bySession).length===0 && <p className="small">Aucune présence ce jour‑là.</p>}

      {Object.entries(bySession).map(([sess, rows])=>(
        <div key={sess} className="card" style={{marginTop:12}}>
          <div style={{fontWeight:700, marginBottom:8}}>Session : {sess} — {rows.length} présents</div>
          <div className="list">
            {rows.map((r,i)=>{
              const m = r.member || {}
              return <div key={i} className="item">
                <div>
                  <div style={{fontWeight:700}}>{m.firstName} {m.lastName}</div>
                  <div className="small">{r.disciplineLabel} • {new Date(r.ts).toLocaleTimeString()}</div>
                </div>
                {countMissingDocs(m)>0 && <span className="badge red">Docs manquants</span>}
              </div>
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
