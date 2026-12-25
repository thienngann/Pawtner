import { ArrowUpRight, CircleCheck, ClipboardCheck, Flag, Heart, HeartHandshake, MapPin, MessagesSquare, PawPrint, Search, ShieldCheck, Store, UserRoundPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pets from '../../assets/login-pets.png'
import logo from '../../assets/paw-print.svg'
import communityPhoto from '../../assets/search/pets.jpg'
import communityCat from '../../assets/search/window-pets.jpg'
import { placeTypes } from '../../features/places/mapPlaces'
import { shopDetailsPath } from '../../features/shops/shopApi'
import { useShops } from '../../features/shops/useShopRequest'
import './landingPage.css'

const categoryDescriptions = {
  'Thú y': 'Tìm phòng khám và bệnh viện thú y để chăm sóc sức khỏe cho bé.',
  'Pet shop': 'Tìm đồ dùng, thức ăn và các dịch vụ chăm sóc như tắm, cắt tỉa lông.',
  'Khách sạn thú cưng': 'Tham khảo các địa điểm trông giữ và lưu trú khi bạn bận hoặc đi xa.',
}

const benefits = [
  { Icon: Store, title: 'Khám phá cơ sở', text: 'Tìm địa điểm và dịch vụ cho bé', href: '#co-so' },
  { Icon: MessagesSquare, title: 'Kết nối cộng đồng', text: 'Chia sẻ cùng người yêu thú cưng', href: '#cong-dong' },
  { Icon: ShieldCheck, title: 'Xét duyệt và báo cáo', text: 'Hồ sơ cơ sở và nội dung báo cáo', href: '#trach-nhiem' },
]

const steps = [
  { Icon: UserRoundPlus, title: 'Tạo tài khoản', text: 'Chọn vai trò Chủ thú cưng và đăng ký bằng thông tin cơ bản.' },
  { Icon: Search, title: 'Khám phá điều bé cần', text: 'Tìm cơ sở trên bản đồ và xem thông tin dịch vụ trước khi đặt lịch.' },
  { Icon: MessagesSquare, title: 'Kết nối và chia sẻ', text: 'Đăng bài, trò chuyện và chia sẻ trải nghiệm với cộng đồng Pawtner.' },
]

const commitments = [
  { Icon: ClipboardCheck, title: 'Xét duyệt hồ sơ cơ sở', text: 'Chủ cửa hàng gửi thông tin và hồ sơ cơ sở để Pawtner xét duyệt.' },
  { Icon: Flag, title: 'Tiếp nhận báo cáo', text: 'Bạn có thể báo cáo bài đăng hoặc tài khoản có dấu hiệu vi phạm.' },
  { Icon: HeartHandshake, title: 'Cùng giữ cộng đồng tích cực', text: 'Chia sẻ thông tin chính xác và tôn trọng những người cùng tham gia.' },
]

const questions = [
  ['Pawtner dành cho ai?', 'Pawtner dành cho chủ thú cưng muốn khám phá cơ sở và kết nối cộng đồng, cùng chủ cửa hàng muốn giới thiệu cơ sở của mình.'],
  ['Tôi có thể tìm thấy những loại hình cơ sở nào?', 'Bản đồ có ba danh mục gồm Thú y, Pet shop và Khách sạn thú cưng. Một số Pet shop có thêm dịch vụ spa và chăm sóc.'],
  ['Chủ cửa hàng tham gia Pawtner như thế nào?', 'Chọn vai trò Chủ cửa hàng khi đăng ký, sau đó bổ sung thông tin và hồ sơ cơ sở để gửi xét duyệt.'],
  ['Nếu quên mật khẩu, tôi cần làm gì?', 'Chọn Quên mật khẩu ở trang đăng nhập, nhập email hoặc số điện thoại đã đăng ký, xác nhận mã OTP và đặt mật khẩu mới.'],
]

function Brand() {
  return <Link className="landing-brand" to="/"><img src={logo} width={42} height={42} alt="" />Pawtner</Link>
}

export default function LandingPage() {
  const shops = useShops()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  const featuredPlace = shops.status === 'ready' ? shops.data.find(({ imageUrl }) => imageUrl) ?? shops.data[0] : undefined
  return (
    <div className="landing-page">
      <header className="landing-topbar" data-scrolled={scrolled || undefined}>
        <div className="landing-container landing-header">
          <Brand />
          <nav aria-label="Tài khoản">
            <Link className="landing-text-link" to="/login">Đăng nhập</Link>
            <Link className="landing-button" to="/register">Đăng ký</Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="landing-warm" id="gioi-thieu">
          <div className="landing-container landing-hero landing-split">
            <div>
              <span className="landing-kicker landing-chip"><PawPrint size={16} /> Người bạn đồng hành của sen</span>
              <h1>Yêu thương bé cưng,<br /><em>đã có Pawtner.</em></h1>
              <p>Khám phá cửa hàng, spa và kết nối với cộng đồng yêu thú cưng. Cùng bạn tìm điều phù hợp cho người bạn nhỏ, mỗi ngày.</p>
              <a className="landing-button" href="#co-so">Bắt đầu khám phá</a>
              <p className="landing-hero-note"><Heart size={19} /> Một nơi dành cho cả sen, boss và những người chăm sóc.</p>
            </div>
            <div className="landing-hero-image">
              <img src={pets} alt="Chó và mèo nằm cạnh nhau trên đệm" />
              <span className="landing-hero-paw" aria-hidden="true"><PawPrint size={32} /></span>
              <div className="landing-hero-card"><Heart size={25} /><div><strong>Bé vui, sen an tâm</strong><p>Kết nối từ những điều nhỏ nhất</p></div></div>
            </div>
          </div>
        </section>
        <nav className="landing-tint" aria-label="Khám phá Pawtner">
          <div className="landing-container landing-benefits">
            {benefits.map(({ Icon, title, text, href }) => (
              <a href={href} key={title}><Icon aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span></a>
            ))}
          </div>
        </nav>
        <section className="landing-container landing-section" id="co-so">
          <div className="landing-section-heading">
            <p className="landing-kicker">Bé cần gì, sen tìm ở đây</p>
            <h2>Những lựa chọn nhỏ. Niềm vui thật to.</h2>
            <p>Từ mua sắm đến chăm sóc, khám phá các loại hình cơ sở trên Pawtner.</p>
          </div>
          <div className="landing-grid">
            {placeTypes.map((type) => {
              const place = shops.status === 'ready' ? shops.data.find((item) => item.category === type) : undefined
              return (
                <Link className="landing-category" key={type} to={place ? shopDetailsPath(place.id) : '/map'}>
                  <img src={place?.imageUrl ?? logo} alt="" loading="lazy"
                    className={place?.imageUrl ? undefined : '!object-contain bg-auth-cream p-8'} />
                  <h3>{type}<ArrowUpRight size={21} aria-hidden="true" /></h3>
                  <p>{categoryDescriptions[type]}</p>
                </Link>
              )
            })}
          </div>
        </section>
        <section className="landing-warm">
          <div className="landing-container landing-section landing-split">
            <div className="landing-place">
              <p className="landing-kicker">Khám phá cơ sở</p>
              {shops.status === 'loading' && <p role="status">Đang tải cửa hàng…</p>}
              {shops.status === 'error' && <p role="alert">{shops.message}</p>}
              {shops.status === 'ready' && !featuredPlace && <p>Chưa có cửa hàng.</p>}
              {featuredPlace && (
                <article>
                  <img src={featuredPlace.imageUrl ?? logo} alt="" loading="lazy"
                    className={featuredPlace.imageUrl ? undefined : '!object-contain bg-auth-cream p-8'} />
                  <h3><Link to={shopDetailsPath(featuredPlace.id)}>{featuredPlace.name}</Link></h3>
                  {featuredPlace.description && <p>{featuredPlace.description}</p>}
                  {featuredPlace.address && <p className="landing-place-address"><MapPin size={18} /> {featuredPlace.address}</p>}
                  {featuredPlace.openingHours && <p>Giờ mở cửa {featuredPlace.openingHours}</p>}
                </article>
              )}
            </div>
            <div>
              <p className="landing-kicker">Hiểu thêm trước khi lựa chọn</p>
              <h2>Tìm nơi phù hợp cho bé.</h2>
              <p>Xem thông tin cơ sở trên bản đồ để chọn dịch vụ phù hợp.</p>
              <ul className="landing-checklist">
                {['Xem địa chỉ và vị trí của cơ sở', 'Tham khảo hình ảnh, giờ mở cửa và dịch vụ', 'Tìm thông tin liên hệ hoặc đặt lịch'].map((item) => <li key={item}><CircleCheck size={20} />{item}</li>)}
              </ul>
              <Link className="landing-button" to="/map">Bắt đầu khám phá</Link>
            </div>
          </div>
        </section>
        <section className="landing-container landing-section landing-split landing-community" id="cong-dong">
          <div>
            <p className="landing-kicker">Có nhau trên hành trình làm sen</p>
            <h2>Chuyện của bé, niềm vui của cả hội.</h2>
            <p>Một góc để chia sẻ trải nghiệm, trò chuyện và kết nối với những người cùng yêu thương thú cưng.</p>
            <div className="landing-tags"><span>Chia sẻ trải nghiệm</span><span>Nhận nuôi</span><span>Chăm sóc</span></div>
            <Link className="landing-button" to="/home">Bắt đầu khám phá</Link>
          </div>
          <div className="landing-community-photos">
            <img src={communityPhoto} alt="Thú cưng trong cộng đồng Pawtner" loading="lazy" />
            <img src={communityCat} alt="Thú cưng bên cửa sổ" loading="lazy" />
          </div>
        </section>
        <section className="landing-warm">
          <div className="landing-container landing-section">
            <div className="landing-section-heading"><p className="landing-kicker">Bắt đầu thật đơn giản</p><h2>Gần hơn với điều tốt đẹp cho bé</h2></div>
            <ol className="landing-grid landing-steps">
              {steps.map(({ Icon, title, text }, index) => <li key={title}><div><span>{index + 1}</span><Icon aria-hidden="true" /></div><h3>{title}</h3><p>{text}</p></li>)}
            </ol>
          </div>
        </section>
        <section className="landing-container landing-section" id="trach-nhiem">
          <div className="landing-split landing-commitment-heading">
            <div><p className="landing-kicker">Yêu thương đi cùng trách nhiệm</p><h2>Kết nối có tâm. Chia sẻ có trách nhiệm.</h2></div>
            <p>Pawtner xét duyệt hồ sơ cơ sở và tiếp nhận báo cáo về nội dung hoặc tài khoản trong cộng đồng.</p>
          </div>
          <div className="landing-grid landing-commitments">
            {commitments.map(({ Icon, title, text }) => <article key={title}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}
          </div>
        </section>
        <section className="landing-container landing-split landing-tint landing-shop" id="chu-cua-hang">
          <img src={communityCat} alt="Thú cưng trong không gian có ánh sáng tự nhiên" loading="lazy" />
          <div>
            <p className="landing-kicker">Bạn là chủ cửa hàng?</p>
            <h2>Cùng Pawtner kết nối với những người yêu thú cưng.</h2>
            <p>Giới thiệu cơ sở, dịch vụ và thông tin liên hệ cho khách hàng.</p>
            <ul className="landing-checklist">
              {['Đăng ký với vai trò Chủ cửa hàng', 'Bổ sung thông tin và hồ sơ cơ sở', 'Gửi hồ sơ để Pawtner xét duyệt'].map((item) => <li key={item}><CircleCheck size={20} />{item}</li>)}
            </ul>
            <Link className="landing-button" to="/register">Bắt đầu khám phá</Link>
          </div>
        </section>
        <section className="landing-container landing-section landing-faq" id="faq">
          <div><p className="landing-kicker">Giải đáp nhỏ cho sen</p><h2>Bạn hỏi,<br />Pawtner trả lời.</h2><MessagesSquare size={42} aria-hidden="true" /></div>
          <div>
            {questions.map(([question, answer]) => <details key={question} open><summary>{question}</summary><p>{answer}</p></details>)}
          </div>
        </section>
        <section className="landing-tint landing-section landing-cta">
          <div className="landing-container">
            <PawPrint size={32} aria-hidden="true" />
            <h2>Thêm kết nối. Thêm yêu thương.</h2>
            <p>Bắt đầu cùng Pawtner, để hành trình chăm sóc bé có thêm người đồng hành.</p>
            <div><Link className="landing-button" to="/register">Tạo tài khoản Pawtner</Link><Link className="landing-button" to="/login">Đăng nhập</Link></div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-grid">
            <div><Brand /><p>Người bạn đồng hành của sen.<br />Kết nối cửa hàng, spa và cộng đồng yêu thú cưng trong cùng một nơi.</p></div>
            <nav aria-label="Khám phá"><strong>Khám phá Pawtner</strong><a href="#gioi-thieu">Về Pawtner</a><a href="#co-so">Cơ sở thú cưng</a><a href="#cong-dong">Cộng đồng</a></nav>
            <nav aria-label="Tham gia"><strong>Tham gia</strong><Link to="/register">Dành cho chủ thú cưng</Link><a href="#chu-cua-hang">Dành cho chủ cửa hàng</a></nav>
            <nav aria-label="Trợ giúp"><strong>Thông tin hữu ích</strong><a href="#faq">Câu hỏi thường gặp</a><Link to="/forgot-password">Khôi phục mật khẩu</Link></nav>
          </div>
          <p className="landing-copyright">© {new Date().getFullYear()} Pawtner</p>
        </div>
      </footer>
    </div>
  )
}
