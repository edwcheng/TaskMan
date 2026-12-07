import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import i18n from '../i18n'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/auth'
import { safeReturnTo } from '../utils/returnUrl'
import LoginView from '../views/LoginView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import PlaceholderView from '../views/PlaceholderView.vue'
import TaskDetailView from '../views/TaskDetailView.vue'
import TaskFormView from '../views/TaskFormView.vue'
import TaskListView from '../views/TaskListView.vue'

// Phase 6 ships the task screens; Phase 7 replaces the remaining placeholders
// (admin screens and profile) with real ones. Meta titles are i18n keys.
const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { public: true, title: 'login.title' },
  },
  {
    path: '/',
    component: AppShell,
    children: [
      { path: '', redirect: { path: '/tasks' } },
      {
        path: 'tasks',
        name: 'tasks',
        component: TaskListView,
        meta: { title: 'taskList.allTasks' },
      },
      {
        path: 'forums/:slug',
        name: 'forum-tasks',
        component: TaskListView,
        meta: { title: 'taskList.forum' },
      },
      {
        path: 'my-tasks',
        name: 'my-tasks',
        component: TaskListView,
        meta: { title: 'taskList.myTasks' },
      },
      {
        path: 'tasks/new',
        name: 'new-task',
        component: TaskFormView,
        meta: { title: 'taskForm.newTask' },
      },
      {
        path: 'tasks/:id',
        name: 'task-detail',
        component: TaskDetailView,
        meta: { title: 'taskList.task' },
      },
      {
        path: 'tasks/:id/edit',
        name: 'task-edit',
        component: TaskFormView,
        meta: { title: 'taskForm.editTask' },
      },
      {
        path: 'admin/users',
        name: 'admin-users',
        component: PlaceholderView,
        props: { title: 'shell.userManagement' },
        meta: { title: 'shell.userManagement', admin: true },
      },
      {
        path: 'admin/forums',
        name: 'admin-forums',
        component: PlaceholderView,
        props: { title: 'shell.forumManagement' },
        meta: { title: 'shell.forumManagement', admin: true },
      },
      {
        path: 'profile',
        name: 'profile',
        component: PlaceholderView,
        props: { title: 'shell.profile' },
        meta: { title: 'shell.profile' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: NotFoundView,
    meta: { title: 'notFound.title' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  // Restore the session on first navigation (the SPA calls /auth/me on boot).
  if (auth.status === 'idle') {
    await auth.bootstrap()
  }

  // Already signed in? Send anonymous visitors home.
  if (to.meta.public === true) {
    if (auth.isAuthenticated) {
      return safeReturnTo(to.query.return) ?? '/'
    }

    return true
  }

  if (!auth.isAuthenticated) {
    return { path: '/login', query: to.fullPath === '/' ? {} : { return: to.fullPath } }
  }

  if (to.meta.admin === true && !auth.isAdmin) {
    return { path: '/tasks' }
  }

  return true
})

router.afterEach((to) => {
  // Outside a component setup, use the i18n instance directly.
  const { t } = i18n.global
  const title = to.meta.title ? `${t(String(to.meta.title))} · TaskMan` : 'TaskMan'

  document.title = title
})

export default router
