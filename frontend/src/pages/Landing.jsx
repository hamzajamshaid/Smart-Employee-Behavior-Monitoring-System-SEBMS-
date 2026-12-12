import { useNavigate } from 'react-router-dom'

const features = [
  { title: 'Batch behavior analysis', text: 'Presence, facial expression, response time, and transcript sentiment are analyzed in scheduled processing cycles.' },
  { title: 'Customer ticket management', text: 'Customers open tickets, chat with staff in real time, and mark issues resolved.' },
  { title: 'Automatic assignment', text: 'A new ticket goes to the active employee with the fewest open tickets.' },
  { title: 'Ticket quality scoring', text: 'Customer ratings and chat sentiment combine into a quality score, with flagged messages for review.' },
]

const steps = [
  { n: '01', title: 'Collect', text: 'Conversations are captured with transcripts, response times, and customer feedback as they happen.' },
  { n: '02', title: 'Process', text: 'SEBMS scores each interaction in scheduled batches so results stay consistent and comparable.' },
  { n: '03', title: 'Review', text: 'Supervisors check quality scores and flagged messages on the Tickets page and act on them.' },
]

const roles = [
  { role: 'Admin', text: 'Oversees ticket quality, flagged messages, and staff assignments.' },
  { role: 'Employee', text: 'Handles assigned tickets and chats with customers.' },
  { role: 'Customer', text: 'Opens tickets, chats with staff, and rates resolved issues.' },
]

export default function Landing() {
  const navigate = useNavigate()
  const navy = '#0c2340'
  const teal = '#2ec4b6'
  const slate = '#3d5a80'
  const tint = '#e8f1f5'
  const border = '#cfe0ea'

  const btnPrimary = {
    padding: '12px 28px', borderRadius: '8px', border: 'none', background: navy,
    color: '#fff', fontSize: '15px', fontWeight: '700', cursor: 'pointer',
  }
  const btnGhost = {
    padding: '12px 28px', borderRadius: '8px', border: `1px solid ${navy}`,
    background: 'transparent', color: navy, fontSize: '15px', fontWeight: '700', cursor: 'pointer',
  }
  const sectionTitle = { fontSize: '32px', fontWeight: '800', margin: '0 0 12px 0', color: navy, textAlign: 'center' }
  const sectionSub = { fontSize: '16px', color: slate, margin: '0 auto 48px auto', maxWidth: '640px', textAlign: 'center', lineHeight: '1.6' }
  const card = { background: '#fff', border: `1px solid ${border}`, borderRadius: '12px', padding: '28px' }
  const cardBar = { width: '40px', height: '4px', background: teal, borderRadius: '2px', marginBottom: '18px' }
  const cardTitle = { fontSize: '18px', fontWeight: '700', margin: '0 0 10px 0', color: navy }
  const cardText = { fontSize: '14px', color: slate, lineHeight: '1.6', margin: 0 }
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', color: navy, background: '#fff' }}>
      <style>{`
        .landing-shield-wrap { width: 44px; perspective: 300px; flex-shrink: 0; }
        .landing-shield-flip { position: relative; width: 100%; transform-style: preserve-3d; animation: sebms-landing-flip 12s linear infinite; }
        .landing-shield-face { display: block; width: 100%; height: auto; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
        .landing-shield-back { position: absolute; top: 0; left: 0; transform: rotateY(180deg); }
        @keyframes sebms-landing-flip { from { transform: rotateY(0deg); } to { transform: rotateY(360deg); } }
        @media (prefers-reduced-motion: reduce) { .landing-shield-flip { animation: none; } }
        .landing-nav { background: #fff; border-bottom: 1px solid #cfe0ea; padding: 8px 60px; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 100; }
        .landing-nav-links { display: flex; gap: 28px; align-items: center; }
        .landing-nav-links a { color: #3d5a80; text-decoration: none; font-size: 14px; font-weight: 600; }
        .landing-nav-links a:hover { color: #0c2340; }
        .landing-hero { background: linear-gradient(180deg, #e8f1f5 0%, #fff 100%); padding: 48px 60px 48px; }
        .landing-hero-grid { display: grid; grid-template-columns: 1fr 1.05fr; gap: 64px; align-items: center; max-width: 1140px; margin: 0 auto; }
        .landing-section { padding: 96px 60px; }
        .landing-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; max-width: 1100px; margin: 0 auto; }
        .landing-cta { background: #0c2340; padding: 88px 60px; text-align: center; }
        .landing-footer { padding: 28px 60px; background: #fff; border-top: 1px solid #cfe0ea; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
        @media (max-width: 900px) {
          .landing-nav { padding: 14px 20px; }
          .landing-nav-links a { display: none; }
          .landing-hero { padding: 56px 20px 64px; }
          .landing-hero-grid { grid-template-columns: 1fr; gap: 40px; }
          .landing-section { padding: 64px 20px; }
          .landing-cta { padding: 64px 20px; }
          .landing-footer { padding: 28px 20px; }
        }
      `}</style>

      <nav className="landing-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => window.scrollTo(0, 0)}>
          <div className="landing-shield-wrap">
            <div className="landing-shield-flip">
              <img className="landing-shield-face" src="/sebms-shield.png" alt="" />
              <img className="landing-shield-face landing-shield-back" src="/sebms-shield.png" alt="" aria-hidden="true" />
            </div>
          </div>
          <img src="/sebms-wordmark.png" alt="SEBMS" style={{ width: '170px', maxWidth: '100%', height: 'auto', display: 'block' }} />
        </div>
        <div className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#roles">Roles</a>
          <button onClick={() => navigate('/login')} style={{ ...btnPrimary, padding: '10px 24px', fontSize: '14px' }}>Login</button>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-grid">
          <div>
            <h1 style={{ fontSize: '46px', fontWeight: '800', lineHeight: '1.15', letterSpacing: '-1px', margin: '0 0 20px 0', color: navy }}>
              Fair, private performance insights for customer service teams
            </h1>
            <p style={{ fontSize: '18px', color: slate, lineHeight: '1.7', margin: '0 0 36px 0', maxWidth: '520px' }}>
              SEBMS analyzes customer service interactions in scheduled batches and turns them into clear performance insights for admins, employees, and customers.
            </p>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <button onClick={() => navigate('/login')} style={btnPrimary}>Login to SEBMS</button>
              <button onClick={() => scrollTo('how')} style={btnGhost}>How it works</button>
            </div>
          </div>
          <div style={{ border: `1px solid ${border}`, borderRadius: '12px', overflow: 'hidden', background: '#fff', maxWidth: '560px', justifySelf: 'end', width: '100%', boxShadow: '0 24px 48px -28px rgba(12,35,64,0.35)' }}>
            <img src="/dashboard-preview.png" alt="SEBMS dashboard preview" style={{ display: 'block', width: '100%', height: 'auto' }} />
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <h2 style={sectionTitle}>What SEBMS does</h2>
        <p style={sectionSub}>Built for customer service teams that want consistent measurement and transparent feedback.</p>
        <div className="landing-grid-2">
          {features.map(f => (
            <div key={f.title} style={card}>
              <div style={cardBar} />
              <h3 style={cardTitle}>{f.title}</h3>
              <p style={cardText}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="landing-section" style={{ background: tint }}>
        <h2 style={sectionTitle}>How it works</h2>
        <p style={sectionSub}>Every result follows the same three steps, so each score can be traced back to the interactions behind it.</p>
        <div className="landing-grid-2">
          {steps.map(s => (
            <div key={s.n} style={card}>
              <div style={{ fontSize: '28px', fontWeight: '800', color: teal, lineHeight: '1', marginBottom: '16px' }}>{s.n}</div>
              <h3 style={cardTitle}>{s.title}</h3>
              <p style={cardText}>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="roles" className="landing-section">
        <h2 style={sectionTitle}>Who uses SEBMS</h2>
        <p style={sectionSub}>Each role sees only what it needs.</p>
        <div className="landing-grid-2">
          {roles.map(r => (
            <div key={r.role} style={card}>
              <h3 style={cardTitle}>{r.role}</h3>
              <p style={cardText}>{r.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <h2 style={{ fontSize: '30px', fontWeight: '800', color: '#fff', margin: '0 0 12px 0' }}>Ready to sign in?</h2>
        <p style={{ fontSize: '16px', color: '#cfe0ea', margin: '0 auto 28px auto', maxWidth: '560px', lineHeight: '1.6' }}>Use your role's login to access your dashboard.</p>
        <button onClick={() => navigate('/login')} style={{ ...btnPrimary, background: teal, color: navy }}>Go to login</button>
      </section>

      <footer className="landing-footer">
        <div style={{ fontSize: '14px', color: slate }}>SEBMS, Smart Employee Behavior Monitoring System</div>
        <button onClick={() => navigate('/login')} style={{ background: 'none', border: 'none', color: navy, fontWeight: '700', cursor: 'pointer', fontSize: '14px' }}>Login</button>
      </footer>
    </div>
  )
}
