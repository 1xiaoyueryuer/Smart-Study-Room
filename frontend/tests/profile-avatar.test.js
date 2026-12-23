import test from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { useProfileAvatar } from '../src/composables/useProfileAvatar.js'

function setup(readerResult = 'data:image/png;base64,abc') {
  const calls = []
  const auth = reactive({ user: { id: 7, real_name: '林晓雨' } })
  const avatarStore = {
    data: '',
    load() { calls.push('load') },
    setAvatar(value) { this.data = value; calls.push(['set', value]) },
    reset() { this.data = ''; calls.push('reset') }
  }
  const input = { clicked: 0, click() { this.clicked++ } }
  let reader
  const fileReaderFactory = () => {
    reader = {
      result: readerResult,
      readAsDataURL(file) { calls.push(['read', file.name]); if (reader.onload) reader.onload() }
    }
    return reader
  }
  const avatar = useProfileAvatar({ auth, avatarStore, getInput: () => input, fileReaderFactory })
  return { avatar, auth, avatarStore, calls, input, readerFactory: () => reader }
}

test('profile avatar loads on identity change and derives the initial from real name', () => {
  const { avatar, calls } = setup()
  assert.equal(avatar.avatarInitial.value, '林')
  assert.deepEqual(calls, ['load'])
})

test('profile avatar validates file type, size, read failure and invalid data URL', () => {
  const { avatar, avatarStore, calls } = setup()
  const event = files => ({ target: { files, value: 'chosen' } })
  avatar.onAvatarFile(event([{ name: 'a.gif', type: 'image/gif', size: 10 }]))
  assert.match(avatar.avatarError.value, /PNG、JPEG 或 WebP/)
  avatar.onAvatarFile(event([{ name: 'big.png', type: 'image/png', size: 2 * 1024 * 1024 + 1 }]))
  assert.match(avatar.avatarError.value, /2MB/)
  const bad = setup('not-image')
  bad.avatar.onAvatarFile(event([{ name: 'bad.png', type: 'image/png', size: 10 }]))
  assert.match(bad.avatar.avatarError.value, /图片读取失败/)
  assert.equal(avatarStore.data, '')
  assert.deepEqual(calls, ['load'])
})

test('profile avatar accepts valid image files and resets state', () => {
  const { avatar, avatarStore, calls, input } = setup()
  avatar.pickAvatar()
  assert.equal(input.clicked, 1)
  const target = { files: [{ name: 'ok.png', type: 'image/png', size: 100 }], value: 'chosen' }
  avatar.onAvatarFile({ target })
  assert.equal(target.value, '')
  assert.equal(avatarStore.data, 'data:image/png;base64,abc')
  assert.equal(avatar.avatarError.value, '')
  avatar.resetAvatar()
  assert.equal(avatarStore.data, '')
  assert.deepEqual(calls.slice(-2), [['set', 'data:image/png;base64,abc'], 'reset'])
})
