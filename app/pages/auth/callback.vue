<script setup lang="ts">
definePageMeta({
  layout: false,
})

const userStore = useUserStore()

const status = shallowRef<'checking' | 'error'>('checking')
const message = shallowRef('正在完成云乐坊登录确认…')

onMounted(async () => {
  try {
    const { redirect } = await userStore.completeCallback()
    window.location.replace(redirect)
  }
  catch (cause) {
    console.error('[auth/callback]', cause)
    status.value = 'error'
    message.value = cause instanceof Error && cause.message
      ? cause.message
      : '云乐坊登录状态同步失败，请重试'
  }
})
</script>

<template>
  <main class="callback-shell">
    <section class="callback-card" role="status" aria-live="polite">
      <span
        class="callback-icon"
        :class="status === 'checking' ? 'i-svg-spinners:pulse' : 'i-ri-error-warning-line'"
      />
      <h1 class="font-zmx">
        {{ status === 'checking' ? '正在登录' : '暂时无法登录' }}
      </h1>
      <p>{{ message }}</p>
      <div v-if="status === 'error'" class="callback-actions">
        <button type="button" class="primary-btn" @click="userStore.login('/')">
          重新登录
        </button>
        <NuxtLink to="/" class="ghost-link">
          返回首页
        </NuxtLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.callback-shell {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background: var(--sfc-paper);
  color: var(--sfc-ink);
}

.callback-card {
  width: min(100%, 24rem);
  display: grid;
  justify-items: center;
  gap: 0.85rem;
  padding: 2rem 1.5rem;
  border: 1px solid var(--sfc-border-strong);
  border-radius: 12px;
  background: var(--sfc-control);
  box-shadow: var(--sfc-control-shadow);
  text-align: center;
}

.callback-icon {
  width: 2rem;
  height: 2rem;
  color: var(--sfc-seal);
}

.callback-card h1 {
  font-size: 1.75rem;
  color: var(--sfc-seal);
}

.callback-card p {
  font-size: 0.92rem;
  color: var(--sfc-ink-muted);
  line-height: 1.6;
}

.callback-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.35rem;
}

.primary-btn {
  padding: 0.48rem 1.2rem;
  border-radius: 999px;
  background: var(--sfc-seal);
  color: var(--sfc-gold-soft);
  font-weight: 800;
}

.ghost-link {
  padding: 0.48rem 1rem;
  border: 1px solid var(--sfc-border);
  border-radius: 999px;
  color: var(--sfc-ink);
  font-size: 0.9rem;
}
</style>
