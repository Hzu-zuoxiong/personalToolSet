const getters = {
  sidebar: state => state.app.sidebar,
  device: state => state.app.device,
  token: state => state.user.token,
  name: state => state.user.name,
  avatar: state => state.user.avatar,
  showLoginModal: state => state.user.showLoginModal,
  loginRedirect: state => state.user.loginRedirect
}
export default getters
