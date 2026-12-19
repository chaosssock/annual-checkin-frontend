import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import { Field, Button, Loading } from 'vant'
import 'vant/lib/index.css'
import router from './router'
import App from './App.vue'
import './styles/common.css'

// 签到端按需注册 Vant 组件（van-field/van-button/van-loading），后台/大屏用 Element Plus。
// 用按需引入而非全量 use(Vant)，避免把 Vant 全部组件打进主包。
createApp(App).use(createPinia()).use(router).use(ElementPlus)
  .use(Field).use(Button).use(Loading)
  .mount('#app')
