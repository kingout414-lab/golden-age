import { ArrowDown, ArrowRight, Heart, Menu, ShieldCheck, Sparkles, UsersRound, Footprints } from 'lucide-react'
import { Button } from './components/Button'
import { Card } from './components/Card'
import SettingsHelp from './components/SettingsHelp'

const pillars = [
  { icon: Heart, label: '건강한 하루', copy: '무리 없이 이어가는\n나만의 건강 루틴', number: '01' },
  { icon: ShieldCheck, label: '안심되는 일상', copy: '매일의 걸음에 더하는\n세심한 안전', number: '02' },
  { icon: UsersRound, label: '따뜻한 연결', copy: '가까운 이웃과 나누는\n기분 좋은 동행', number: '03' },
]

export default function App({ onStart }: { onStart: () => void }) {
  return (
    <main>
      <header className="site-header page-shell">
        <a className="brand" href="#home" aria-label="골든에이지 홈"><span className="brand-mark">G</span><span>GOLDEN AGE<small>WELLNESS, TOGETHER</small></span></a>
        <nav className="desktop-nav" aria-label="주요 메뉴"><a href="#about">서비스 소개</a><a href="#values">우리의 가치</a><a href="#contact">함께하기</a></nav>
        <SettingsHelp />
        <Button variant="secondary" className="header-cta" onClick={onStart}>시작하기 <ArrowRight size={17} /></Button>
        <button className="mobile-menu" aria-label="메뉴 열기"><Menu /></button>
      </header>

      <section className="hero page-shell" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span /> A BETTER EVERYDAY, TOGETHER</div>
          <h1>오늘을 더 건강하고,<br /><em>따뜻하게</em></h1>
          <p className="hero-description">나답게 걷고, 서로 안부를 나누며,<br className="desktop-break" /> 매일의 작은 순간을 더 든든하게.</p>
          <div className="hero-actions"><Button onClick={onStart}>시작하기 <ArrowRight size={18} /></Button><a className="quiet-link" href="#about">서비스 둘러보기 <ArrowDown size={16} /></a></div>
          <div className="hero-note"><span className="note-dot"><Heart size={15} /></span><span>당신의 일상 가까이, 언제나 함께</span></div>
        </div>
        <div className="hero-art" aria-label="햇살이 드는 정원에서 나란히 걷는 두 사람의 모습" role="img">
          <div className="sun-disc" /><div className="art-ring art-ring--one" /><div className="art-ring art-ring--two" />
          <div className="landscape"><div className="hill hill--back" /><div className="hill hill--front" /><div className="path" /><div className="person person--one"><i /><b /><span /></div><div className="person person--two"><i /><b /><span /></div><div className="plant plant--one">✳</div><div className="plant plant--two">✳</div></div>
          <div className="art-caption"><span className="caption-icon"><Sparkles size={16} /></span><span><b>매일의 순간이</b><small>더 빛나도록</small></span></div>
          <span className="art-index">SEOUL · 09:40 AM</span>
        </div>
        <a href="#values" className="scroll-cue"><span /> SCROLL TO DISCOVER</a>
      </section>

      <section className="intro-section" id="about"><div className="page-shell intro-inner"><div className="intro-kicker">A LITTLE MORE <span>CARE</span></div><p>좋은 하루는 거창한 변화보다<br /><strong>작은 안심과 다정한 연결</strong>에서 시작됩니다.</p><span className="intro-spark">✳</span></div></section>

      <section className="values-section page-shell" id="values">
        <div className="section-heading"><div><div className="eyebrow"><span /> OUR PROMISE</div><h2>일상에 꼭 필요한<br /><em>세 가지 마음</em></h2></div><p>골든에이지는 건강과 안전, 그리고<br />사람 사이의 따뜻한 연결을 생각합니다.</p></div>
        <div className="value-grid">{pillars.map(({ icon: Icon, label, copy, number }) => <Card className="value-card" key={number}><div className="card-top"><span className="value-icon"><Icon size={22} strokeWidth={1.7} /></span><span className="card-number">{number}</span></div><h3>{label}</h3><p>{copy}</p><a href="#contact" aria-label={`${label} 자세히 보기`}><ArrowRight size={18} /></a></Card>)}</div>
        <div className="walk-note"><span className="walk-icon"><Footprints size={21} /></span><span>좋은 변화는, 오늘의 한 걸음에서 시작돼요.</span><span className="walk-line" /></div>
      </section>

      <footer id="contact"><div className="page-shell footer-inner"><a className="brand brand--footer" href="#home"><span className="brand-mark">G</span><span>GOLDEN AGE<small>WELLNESS, TOGETHER</small></span></a><p>당신의 오늘을 함께 응원합니다.</p><span className="copyright">© 2026 GOLDEN AGE</span></div></footer>
    </main>
  )
}
