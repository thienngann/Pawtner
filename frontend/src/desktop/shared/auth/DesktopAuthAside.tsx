import { Link } from 'react-router-dom'
import loginPets from '../../../assets/login-pets.png'
import pawPrint from '../../../assets/paw-print.svg'

const copy = {
  login: ['Tài khoản của bạn', 'Chào mừng bạn trở lại!', 'Đăng nhập để tiếp tục chăm sóc thú cưng yêu của bạn.'],
  register: ['Tài khoản mới', 'Khởi đầu mới, thật đơn giản.', 'Tạo tài khoản của bạn chỉ với một vài thông tin cơ bản.'],
  recovery: ['Tài khoản của bạn', 'Đừng lo nhé, đã có Pawtner!', 'Lấy lại mật khẩu để tiếp tục chăm sóc thú cưng yêu của bạn.'],
}

export type AuthScreen = keyof typeof copy

export function DesktopAuthAside({ screen }: { screen: AuthScreen }) {
  const [label, title, description] = copy[screen]

  return (
    <aside className="desktop-auth-aside">
      <Link className="desktop-auth-brand" to="/">
        <img src={pawPrint} alt="" width={48} height={48} />
        Pawtner
      </Link>
      <div className="desktop-auth-intro">
        <p className="desktop-auth-eyebrow">{label}</p>
        <p className="desktop-auth-headline">{title}</p>
        <p>{description}</p>
      </div>
      <img className="desktop-auth-photo" src={loginPets} alt="Chó và mèo nằm cạnh nhau trên đệm" />
    </aside>
  )
}
