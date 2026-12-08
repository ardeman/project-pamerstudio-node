// Pamer Studio on the web (cloud-first): plans, posts, media, renders, AI,
// Dashboard + Services. Mac pull/push mirrors Firestore; sync job refreshes account.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js'
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js'
import {
  addDoc, collection, doc, getDoc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where,
} from 'https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js'
import { caption, captionProblems, changePlan, chat as startChat, platforms, videoLines } from './ai.js'
import {
  BOOTSTRAP_OWNER_EMAIL, DOGFOOD_ORG_ID, NETWORKS, PUBLIC_SIGNUP, ensureDogfoodAccess,
} from './saas.js'

// A web app's config is public; the rules are what keep the data private.
const app = initializeApp({
  apiKey: 'AIzaSyCuYmjdFtnIk2fQI4YxMwJardOFY5G26nM',
  authDomain: 'pamer-studio.firebaseapp.com',
  projectId: 'pamer-studio',
  storageBucket: 'pamer-studio.firebasestorage.app',
  appId: '1:1095331486954:web:39fa95d258c6eb1ce30b93',
})
const auth = getAuth(app)
const db = getFirestore(app)

const $ = (id) => document.getElementById(id)
const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const remember = (key, value) => { try { localStorage.setItem(key, value) } catch {} }
const recall = (key) => { try { return localStorage.getItem(key) } catch { return null } }

const SHARED = 'studio'
const SHARED_VIEWS = new Set(['dashboard', 'services', 'screenshots', 'billing'])
const PROJECT_VIEWS = new Set(['plan', 'posts', 'media', 'schedule', 'render', 'ai', 'insights', 'inbox', 'connect'])
const KNOWN_PROJECTS = [
  { id: 'catatsaja', name: 'Catat Saja' },
  { id: 'cobalagi', name: 'Coba Lagi' },
  { id: 'krida', name: 'Krida' },
  { id: 'bilahaksara', name: 'Bilah Aksara' },
  { id: 'bedug', name: 'Bedug' },
]

let projects = []
let brands = [] // org brand stubs (SaaS surface)
let orgId = DOGFOOD_ORG_ID
let orgDoc = null
let current = recall('project') || SHARED
let view = recall('view') || 'dashboard'
let lang = recall('lang') || 'all'
let editing = false
let unsubscribe = null
let brandUnsub = null
let orgUnsub = null
let posts = { project: null, list: [], unsubscribe: null }
let renders = { project: null, list: [], unsubscribe: null }
let schedule = { brand: null, list: [], unsubscribe: null }
let insights = { brand: null, list: [], unsubscribe: null }
let inbox = { brand: null, list: [], unsubscribe: null }
let connections = { brand: null, map: {}, unsubscribe: null }
let credits = { list: [], unsubscribe: null }
let dash = { account: null, renders: [], services: [], syncs: [], unsubscribe: [] }
let postsFilter = recall('postsFilter') || 'todo'
let aiMode = recall('aiMode') || 'chat'
let aiShown = '' // the project and mode the AI view shows, so a snapshot doesn't wipe it
const chats = new Map() // project id → { session, messages }

// Migrate older sessions: shared views belong under Studio, project views need an app.
if (SHARED_VIEWS.has(view)) current = SHARED
else if (current === SHARED || !current) view = 'dashboard', current = SHARED

const isShared = () => current === SHARED

$('google').onclick = () => signInWithPopup(auth, new GoogleAuthProvider())
$('signout').onclick = () => signOut(auth)

onAuthStateChanged(auth, async (user) => {
  $('signout').hidden = !user
  $('who').textContent = user?.email ?? ''
  unsubscribe?.()
  unsubscribe = null
  brandUnsub?.()
  brandUnsub = null
  orgUnsub?.()
  orgUnsub = null
  posts.unsubscribe?.()
  posts = { project: null, list: [], unsubscribe: null }
  renders.unsubscribe?.()
  renders = { project: null, list: [], unsubscribe: null }
  schedule.unsubscribe?.()
  schedule = { brand: null, list: [], unsubscribe: null }
  insights.unsubscribe?.()
  insights = { brand: null, list: [], unsubscribe: null }
  inbox.unsubscribe?.()
  inbox = { brand: null, list: [], unsubscribe: null }
  connections.unsubscribe?.()
  connections = { brand: null, map: {}, unsubscribe: null }
  credits.unsubscribe?.()
  credits = { list: [], unsubscribe: null }
  for (const stop of dash.unsubscribe) stop()
  dash = { account: null, renders: [], services: [], syncs: [], unsubscribe: [] }
  orgDoc = null
  brands = []

  if (!user) {
    $('signin').hidden = false
    $('denied').hidden = true
    $('app').hidden = true
    return
  }

  let access
  try {
    access = await ensureDogfoodAccess({ db, user, doc, setDoc, getDoc, serverTimestamp })
  } catch (error) {
    console.error(error)
    access = { allowed: false, reason: error.message }
  }
  const allowed = !!access.allowed
  $('signin').hidden = allowed
  $('denied').hidden = allowed
  if (!allowed) {
    $('signin').hidden = false
    $('denied').hidden = false
    $('app').hidden = true
    return
  }
  $('app').hidden = false
  orgId = access.orgId || DOGFOOD_ORG_ID

  dash.unsubscribe = [
    onSnapshot(doc(db, 'dashboard', 'account'), (snap) => {
      dash.account = snap.data() ?? null
      if (view === 'dashboard') renderDashboard()
      if (view === 'services') renderServices()
      if (view === 'billing') renderBilling()
    }),
    onSnapshot(collection(db, 'renders'), (snap) => {
      dash.renders = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (view === 'dashboard') renderDashboard()
    }),
    onSnapshot(collection(db, 'services'), (snap) => {
      dash.services = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (view === 'services') renderServices()
    }),
    onSnapshot(query(collection(db, 'syncs'), orderBy('createdAt', 'desc'), limit(5)), (snap) => {
      dash.syncs = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (view === 'dashboard' || view === 'services') {
        if (view === 'dashboard') renderDashboard()
        else renderServices()
      }
    }),
  ]
  orgUnsub = onSnapshot(doc(db, 'orgs', orgId), (snap) => {
    orgDoc = snap.exists() ? { id: snap.id, ...snap.data() } : null
    if (view === 'billing' || view === 'dashboard') {
      if (view === 'billing') renderBilling()
      else renderDashboard()
    }
  })
  credits.unsubscribe = onSnapshot(
    query(collection(db, 'orgs', orgId, 'credits'), orderBy('at', 'desc'), limit(40)),
    (snap) => {
      credits.list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (view === 'billing') renderBilling()
    },
    () => { credits.list = [] },
  )
  brandUnsub = onSnapshot(collection(db, 'orgs', orgId, 'brands'), (snap) => {
    brands = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    if (view === 'connect' || view === 'schedule' || view === 'insights' || view === 'inbox') render()
  })
  unsubscribe = onSnapshot(collection(db, 'projects'), (snap) => {
    projects = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    if (current !== SHARED && !projects.some((p) => p.id === current)) {
      current = projects[0]?.id ?? SHARED
      if (current === SHARED) view = 'dashboard'
      remember('project', current)
      remember('view', view)
    }
    render()
  })
})

$('new-project').onclick = () => createProject()

async function createProject() {
  const known = KNOWN_PROJECTS.filter((k) => !projects.some((p) => p.id === k.id))
  const pick = known.length
    ? window.prompt(`Brand id (${known.map((k) => k.id).join(', ')}, or a new id):`, known[0].id)
    : window.prompt('New brand id (lowercase, no spaces):')
  if (!pick) return
  const id = pick.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
  if (!id) return alert('Need a simple id like catatsaja')
  if (projects.some((p) => p.id === id)) return alert(`Brand ${id} already exists`)
  const name = KNOWN_PROJECTS.find((k) => k.id === id)?.name
    || window.prompt('Display name:', id) || id
  const plan = `# ${name} marketing plan\n\nRegistered from the web. Pull on the Mac with \`node shared/cloud.mjs pull ${id}\` when you want a local copy.\n`
  try {
    await setDoc(doc(db, 'projects', id), {
      name,
      plan,
      planHash: '',
      editedOnWeb: true,
      media: [],
      renders: [],
      updatedAt: serverTimestamp(),
    })
    await setDoc(doc(db, 'orgs', orgId, 'brands', id), {
      name,
      projectId: id,
      status: 'active',
      updatedAt: serverTimestamp(),
    }, { merge: true })
    current = id
    view = 'plan'
    remember('project', current)
    remember('view', view)
  } catch (error) {
    alert(error.message)
  }
}

async function requestSync() {
  const active = dash.syncs.find((s) => ['requested', 'queued', 'running'].includes(s.status))
  if (active) {
    alert(`A sync is already ${active.status}.`)
    return
  }
  try {
    await addDoc(collection(db, 'syncs'), { status: 'requested', createdAt: serverTimestamp() })
  } catch (error) {
    alert(error.message)
  }
}

for (const button of document.querySelectorAll('#shared-nav [data-shared]')) {
  button.onclick = () => {
    current = SHARED
    view = button.dataset.shared
    editing = false
    remember('project', current)
    remember('view', view)
    render()
  }
}

for (const button of document.querySelectorAll('#views [data-view]')) {
  button.onclick = () => {
    view = button.dataset.view
    remember('view', view)
    render()
  }
}

function render() {
  if (isShared() && !SHARED_VIEWS.has(view)) view = 'dashboard'
  if (!isShared() && !PROJECT_VIEWS.has(view)) view = 'plan'

  for (const button of document.querySelectorAll('#shared-nav [data-shared]')) {
    button.classList.toggle('on', isShared() && button.dataset.shared === view)
  }

  $('projects').innerHTML = projects
    .map((p) => `<button type="button" data-id="${esc(p.id)}" class="${!isShared() && p.id === current ? 'on' : ''}">${esc(p.name || p.id)}</button>`)
    .join('') || '<p class="aside-empty">No brands yet — use + Brand</p>'
  for (const button of $('projects').querySelectorAll('button')) {
    button.onclick = () => {
      const wasShared = isShared()
      current = button.dataset.id
      editing = false
      if (wasShared || SHARED_VIEWS.has(view)) view = 'plan'
      remember('project', current)
      remember('view', view)
      render()
    }
  }

  $('views').hidden = isShared()
  for (const button of document.querySelectorAll('#views [data-view]')) button.classList.toggle('on', button.dataset.view === view)
  $('plan').hidden = view !== 'plan'
  $('posts').hidden = view !== 'posts'
  $('media').hidden = view !== 'media'
  $('schedule').hidden = view !== 'schedule'
  $('ai').hidden = view !== 'ai'
  $('render').hidden = view !== 'render'
  $('insights').hidden = view !== 'insights'
  $('inbox').hidden = view !== 'inbox'
  $('connect').hidden = view !== 'connect'
  $('screenshots').hidden = view !== 'screenshots'
  $('dashboard').hidden = view !== 'dashboard'
  $('services').hidden = view !== 'services'
  $('billing').hidden = view !== 'billing'
  if (view === 'dashboard') renderDashboard()
  if (view === 'services') renderServices()
  if (view === 'screenshots') renderScreenshots()
  if (view === 'billing') renderBilling()
  if (isShared()) return

  const project = projects.find((p) => p.id === current)
  if (!project) {
    $('plan').innerHTML = '<p class="note">No brand selected. Use <strong>+ Brand</strong> to register one from the web, or pull/push from the Mac.</p>'
    $('posts').innerHTML = ''
    $('media').innerHTML = ''
    $('schedule').innerHTML = ''
    $('ai').innerHTML = ''
    $('render').innerHTML = ''
    $('insights').innerHTML = ''
    $('inbox').innerHTML = ''
    $('connect').innerHTML = ''
    aiShown = ''
    return
  }
  if (!editing) renderPlan(project)
  watchPosts(project)
  renderMedia(project)
  watchRenders(project)
  watchSchedule(project)
  watchInsights(project)
  watchInbox(project)
  watchConnections(project)
  if (view === 'ai' && aiShown !== `${project.id}/${aiMode}`) renderAI(project)
  if (view === 'schedule') renderSchedule(project)
  if (view === 'insights') renderInsights(project)
  if (view === 'inbox') renderInbox(project)
  if (view === 'connect') renderConnect(project)
}

const EDITOR_URL = 'http://127.0.0.1:3456/'
const isLocalHost = () => {
  const host = location.hostname
  return host === 'localhost' || host === '127.0.0.1'
}

async function editorReachable() {
  try {
    await fetch(EDITOR_URL, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(1200) })
    return true
  } catch {
    return false
  }
}

async function renderScreenshots() {
  const pane = $('screenshots')
  const local = isLocalHost()
  if (!local) {
    pane.innerHTML = `
      <div class="insights">
        <div class="insights-hero">
          <div>
            <h1>Screenshots</h1>
            <p class="lede">App Store / Play decks are edited on the Mac in the shared screenshot editor.</p>
          </div>
        </div>
        ${emptyPanel(
          'Run Studio locally',
          'On the Mac: <code>npm run studio</code> (or <code>npm start</code> → store-screenshots → Studio). Open <code>http://127.0.0.1:4173/</code>, sign in, then open Screenshots here — the editor loads in-page. Export bundles stay under <code>store-screenshots/</code>; the live site keeps plans, media and the shared Dashboard.',
        )}
      </div>`
    return
  }
  pane.innerHTML = `
    <div class="screenshots-shell">
      <div class="screenshots-bar">
        <strong>Store screenshots</strong>
        <span class="note" id="screenshots-status">Checking editor…</span>
        <a class="chip" href="${EDITOR_URL}" target="_blank" rel="noreferrer">Open in tab</a>
      </div>
      <iframe class="screenshots-frame" title="Store screenshot editor" src="${EDITOR_URL}"></iframe>
    </div>`
  const status = $('screenshots-status')
  const up = await editorReachable()
  if (status) {
    status.textContent = up
      ? 'Editor on :3456'
      : 'Editor not running — start with npm run studio'
    status.classList.toggle('warn-text', !up)
  }
}

// The current version of a project, after any snapshot since the view was drawn.
const latest = (project) => projects.find((p) => p.id === project.id) ?? project

// The plan

// The plan it replaces goes into versions (as cloud.mjs push does), in the same transaction.
const savePlan = (project, plan) =>
  runTransaction(db, async (t) => {
    const ref = doc(db, 'projects', project.id)
    const old = (await t.get(ref)).data()?.plan
    if (old === plan) return
    if (old) t.set(doc(collection(ref, 'versions')), { plan: old, by: 'web', savedAt: serverTimestamp() })
    t.update(ref, { plan, editedOnWeb: true, updatedAt: serverTimestamp() })
  })

const when = (ts) => {
  const d = ts?.toDate?.() ?? (typeof ts === 'string' || typeof ts === 'number' ? new Date(ts) : null)
  return d && !Number.isNaN(+d) ? d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''
}

function renderPlan(project) {
  if (!project.plan) {
    $('plan').innerHTML = '<p class="note">This project has no marketing plan.</p>'
    return
  }
  const tasks = project.plan.match(/^\s*(-|\d+\.)\s+\[( |x)\]/gm) ?? []
  const done = tasks.filter((t) => t.includes('[x]')).length
  const progress = tasks.length
    ? `<span class="progress"><span class="track"><span class="fill" style="width:${(100 * done) / tasks.length}%"></span></span>${done} of ${tasks.length} done</span>`
    : ''
  $('plan').innerHTML = `
    <div class="bar">${progress}<span class="grow"></span><span class="note">Updated ${esc(when(project.updatedAt))}</span><button id="edit">Edit</button></div>
    <article class="doc">${markdown(project.plan)}</article>`
  $('edit').onclick = () => editPlan(project)
  countTasks($('plan'))
  const lines = project.plan.split('\n')
  for (const box of $('plan').querySelectorAll('input[data-line]')) {
    box.onchange = () => {
      const n = Number(box.dataset.line)
      lines[n] = lines[n].replace(/\[( |x)\]/, box.checked ? '[x]' : '[ ]')
      savePlan(project, lines.join('\n')).catch((error) => alert(error.message))
    }
  }
  for (const button of $('plan').querySelectorAll('button[data-copy]')) {
    button.onclick = () => copy(button, button.dataset.copy)
  }
}

function editPlan(project) {
  editing = true
  $('plan').innerHTML = `
    <div class="bar"><span class="note">Markdown, as in the file on the Mac.</span>
      <button id="cancel">Cancel</button><button id="save" class="primary">Save</button></div>
    <form id="askplan" class="ask"><input id="planask" placeholder="Ask AI to change the plan, e.g. add a task to post the trailer on Threads" autocomplete="off">
      <button class="primary">Ask AI</button></form>
    <p id="planai" class="note" hidden></p>
    <textarea id="text" spellcheck="false"></textarea>
    <details id="versions"><summary>Earlier versions</summary><p class="note">Loading…</p></details>`
  $('text').value = project.plan
  $('versions').ontoggle = () => { if ($('versions').open) showVersions(project) }
  // The AI's plan only goes into the editor; it saves when Save is pressed.
  $('askplan').onsubmit = (event) => {
    event.preventDefault()
    const ask = $('planask').value.trim()
    if (!ask) return
    const before = $('text').value
    busy($('askplan'), $('planai'), async () => {
      const answer = await changePlan(app, project, before, ask)
      if (!answer.plan?.trim()) throw new Error('The answer came back empty; try again.')
      $('text').value = answer.plan
      $('planask').value = ''
      $('planai').innerHTML = `${esc(answer.summary || 'Changed.')} Check it, then Save. <button class="small" id="undo">Undo</button>`
      $('undo').onclick = () => { $('text').value = before; $('planai').hidden = true }
    })
  }
  $('cancel').onclick = () => { editing = false; render() }
  $('save').onclick = async () => {
    $('save').disabled = true
    try {
      await savePlan(project, $('text').value)
      editing = false
      render()
    } catch (error) {
      alert(error.message)
      $('save').disabled = false
    }
  }
}

// The plans that saves replaced, newest first. Restore only fills the editor.
async function showVersions(project) {
  const box = $('versions')
  try {
    const snap = await getDocs(query(collection(db, 'projects', project.id, 'versions'), orderBy('savedAt', 'desc'), limit(30)))
    const list = snap.docs.map((d) => d.data())
    if (!list.length) return box.querySelector('p').textContent = 'None yet: each save keeps the plan it replaces.'
    box.innerHTML = `<summary>Earlier versions</summary><table>${list.map((v, i) =>
      `<tr><td>${esc(when(v.savedAt))}</td><td>replaced on the ${v.by === 'web' ? 'web' : 'Mac'}</td><td>${v.plan.length.toLocaleString('en-GB')} characters</td><td><button class="small" data-version="${i}">Restore</button></td></tr>`).join('')}</table>`
    for (const button of box.querySelectorAll('button[data-version]')) {
      button.onclick = () => {
        const before = $('text').value
        const v = list[button.dataset.version]
        $('text').value = v.plan
        $('planai').hidden = false
        $('planai').innerHTML = `Restored the plan from ${esc(when(v.savedAt))}. Check it, then Save. <button class="small" id="undo">Undo</button>`
        $('undo').onclick = () => { $('text').value = before; $('planai').hidden = true }
        $('planai').scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
  } catch (error) {
    box.querySelector('p').textContent = error.message
  }
}

// Done / all tasks next to each section heading that has tasks.
function countTasks(root) {
  for (const h2 of root.querySelectorAll('h2')) {
    let done = 0
    let all = 0
    for (let el = h2.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling) {
      for (const box of el.querySelectorAll('input[type=checkbox]')) { all++; if (box.checked) done++ }
    }
    if (all) h2.insertAdjacentHTML('beforeend', `<span class="count${done === all ? ' all' : ''}">${done}/${all}</span>`)
  }
}

async function copy(button, text) {
  await navigator.clipboard.writeText(text)
  const label = button.textContent
  button.textContent = 'Copied'
  setTimeout(() => { button.textContent = label }, 1200)
}

// Enough Markdown for the plans: headings, lists with tasks, tables, code, links.
function inline(text, { copyLinks = false } = {}) {
  const codes = []
  let out = esc(text).replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`)
  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, url) =>
      copyLinks
        ? `${pre}<span class="link"><a href="${url}" target="_blank" rel="noopener">${url}</a><button data-copy="${url}">Copy</button></span>`
        : `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`)
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`)
}

function markdown(text) {
  const lines = text.split('\n')
  const html = []
  let list = null
  const closeList = () => { if (list) html.push(`</${list}>`); list = null }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let m
    if (line.startsWith('```')) {
      closeList()
      const code = []
      while (++i < lines.length && !lines[i].startsWith('```')) code.push(lines[i])
      html.push(`<pre>${esc(code.join('\n'))}</pre>`)
    } else if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
      closeList()
      html.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`)
    } else if (line.startsWith('|')) {
      closeList()
      const rows = []
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++])
      i--
      const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
      const body = rows.slice(rows[1]?.match(/^\|[\s:|-]+$/) ? 2 : 1)
      html.push(`<div class="table"><table><thead><tr>${cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
        .map((row) => `<tr>${cells(row).map((c) => `<td>${inline(c, { copyLinks: true })}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`)
    } else if ((m = line.match(/^\s*(-|\d+\.)\s+(.*)/))) {
      const kind = m[1] === '-' ? 'ul' : 'ol'
      if (list !== kind) { closeList(); list = kind; html.push(`<${kind}>`) }
      const task = m[2].match(/^\[( |x)\]\s+(.*)/)
      html.push(task
        ? `<li class="task${task[1] === 'x' ? ' done' : ''}"><label><input type="checkbox" data-line="${i}"${task[1] === 'x' ? ' checked' : ''}><span>${inline(task[2])}</span></label></li>`
        : `<li>${inline(m[2])}</li>`)
    } else if (line.trim() === '') {
      closeList()
    } else {
      closeList()
      const para = [line]
      while (i + 1 < lines.length && lines[i + 1].trim() && !/^(#|\||```|\s*(-|\d+\.)\s)/.test(lines[i + 1])) para.push(lines[++i])
      html.push(`<p>${inline(para.join(' '))}</p>`)
    }
  }
  closeList()
  return html.join('\n')
}

// Posts: the calendar's entries (projects/{id}/posts), pushed with their
// captions checked or their drafts split into what gets pasted. Approving and
// marking posted reach calendar.json on pull.

function watchPosts(project) {
  if (posts.project === project.id) return renderPosts()
  posts.unsubscribe?.()
  posts = { project: project.id, list: [], unsubscribe: null, loaded: false }
  posts.unsubscribe = onSnapshot(collection(db, 'projects', project.id, 'posts'), (snap) => {
    posts.list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    posts.loaded = true
    renderPosts()
  })
}

const today = () => new Date().toLocaleDateString('en-CA')
const day = (date) => new Date(`${date}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const setPost = (post, fields) =>
  updateDoc(doc(db, 'projects', posts.project, 'posts', post.id), { ...fields, changedOnWeb: serverTimestamp() }).catch((error) => alert(error.message))

function renderPosts() {
  if (!posts.loaded) return
  if (!posts.list.length) {
    $('posts').innerHTML = '<p class="note">No posting calendar for this project.</p>'
    return
  }
  const shown = posts.list.filter((p) => postsFilter === 'all' || !p.posted)
  const texts = [] // what each Copy button copies
  const copyButton = (text, label = 'Copy') => `<button class="small" data-copy-text="${texts.push(text) - 1}">${label}</button>`
  const groups = Map.groupBy(shown, (p) => p.date)
  $('posts').innerHTML = `
    <div class="bar"><nav class="filters">${[['todo', 'To post'], ['all', 'All']].map(([key, label]) => `<button data-filter="${key}" class="${key === postsFilter ? 'on' : ''}">${label}</button>`).join('')}</nav>
      <span class="note">${posts.list.filter((p) => p.posted).length} of ${posts.list.length} posted</span></div>
    ${shown.length ? '' : '<p class="note">Everything is posted.</p>'}
    ${[...groups].map(([date, items]) => {
      const due = date < today() ? ' <span class="chip warn">Overdue</span>' : date === today() ? ' <span class="chip ok">Today</span>' : ''
      return `<h2 class="day">${esc(day(date))}${due}</h2>${items.map((p) => postCard(p, copyButton)).join('')}`
    }).join('')}`
  for (const button of $('posts').querySelectorAll('button[data-filter]')) {
    button.onclick = () => { postsFilter = button.dataset.filter; remember('postsFilter', postsFilter); renderPosts() }
  }
  for (const button of $('posts').querySelectorAll('button[data-copy-text]')) {
    button.onclick = () => copy(button, texts[button.dataset.copyText])
  }
  for (const button of $('posts').querySelectorAll('button[data-act]')) {
    const post = posts.list.find((p) => p.id === button.closest('[data-post]').dataset.post)
    button.onclick = () => {
      button.disabled = true
      setPost(post, {
        approve: { approved: new Date().toISOString() },
        unapprove: { approved: null },
        posted: { posted: today() },
        unposted: { posted: null },
      }[button.dataset.act])
    }
  }
}

function postCard(p, copyButton) {
  const ready = p.captions?.every((c) => !c.problems.length)
  const status = p.posted ? `<span class="chip ok">Posted ${esc(day(p.posted))}</span>`
    : p.approved ? '<span class="chip ok">Approved</span>'
    : p.captions || p.parts ? '<span class="chip">Ready</span>'
    : '<span class="chip warn">To draft</span>'
  const langs = p.lang === 'both' ? 'EN + ID' : p.lang.toUpperCase()
  const links = p.link
    ? `<div class="links"><span class="note">Campaign links</span>${copyButton(p.link.play, 'Google Play')}${copyButton(p.link.appStore, 'App Store')}</div>`
    : '<p class="note error">No campaign link for this source.</p>'
  const body = p.captions ? p.captions.map((c) => captionPreview(p, c, copyButton)).join('')
    : p.parts ? p.parts.map((part) => part.label
      ? `<div class="part"><div class="part-head"><span class="label">${esc(part.label)}</span>${copyButton(part.text)}</div><div class="part-text">${linkify(part.text)}</div></div>`
      : `<div class="doc guide">${markdown(part.text)}</div>`).join('')
    : '<p class="note">Not drafted yet: a session on the Mac drafts it into captions.json.</p>'
  // Approving is for apps the server will post to (captions); the rest are posted by hand.
  const actions = [
    p.captions && !p.posted && (p.approved
      ? '<button class="small" data-act="unapprove">Unapprove</button>'
      : `<button class="small primary" data-act="approve"${ready ? '' : ' disabled title="Fix the captions first"'}>Approve</button>`),
    p.posted ? '<button class="small" data-act="unposted">Not posted</button>' : '<button class="small" data-act="posted">Mark as posted</button>',
  ].filter(Boolean).join('')
  return `<article class="post" data-post="${esc(p.id)}">
    <div class="post-head"><div><div class="name">${esc(p.platform)}</div><div class="meta"><span class="lang">${langs}</span><span>${esc(p.id)}</span>${p.draft ? `<span>${esc(p.draft)}</span>` : ''}</div></div>${status}</div>
    ${p.notes ? `<p class="note">${esc(p.notes)}</p>` : ''}
    ${body}
    ${links}
    <div class="actions">${p.approved && !p.posted ? '<span class="note">Approved: run <code>node cloud/posting-worker.mjs</code> once OAuth is connected, or use <strong>Schedule</strong> from Media for SaaS publish.</span>' : ''}<span class="grow"></span>${actions}</div>
  </article>`
}

// A caption as the app shows it, with its length against the app's limit.
function captionPreview(p, c, copyButton) {
  const count = c.used != null ? `<span class="${c.used > p.limits.caption ? 'over' : ''}">${c.used} / ${p.limits.caption}</span>` : ''
  return `<div class="preview-post">
    <div class="part-head"><span class="label">${esc(p.platform)} · ${c.lang.toUpperCase()}</span>${count}<span class="grow"></span>${c.title ? copyButton(c.title, 'Copy title') : ''}${c.caption != null ? copyButton(c.caption) : ''}</div>
    ${c.title ? `<div class="post-title">${esc(c.title)}</div>` : ''}
    <div class="part-text">${c.caption != null ? linkify(c.caption) : ''}</div>
    ${c.problems.length ? `<p class="note error">${c.problems.map(esc).join(' · ')}</p>` : ''}
  </div>`
}

const linkify = (text) => esc(text).replace(/https?:\/\/[^\s<)]+/g, (url) => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`)

// Media

function renderMedia(project) {
  const media = project.media ?? []
  if (!media.length) {
    $('media').innerHTML = '<p class="note">No media pushed for this project.</p>'
    return
  }
  const shown = media.filter((m) => lang === 'all' || new RegExp(`[-_.]${lang}([-_.]|$)`).test(m.path) || !/[-_.](en|id)([-_.]|$)/.test(m.path))
  // Paths start with out/; files right in it are the project's main media.
  const groups = Map.groupBy(shown, (m) => m.path.replace(/\/?[^/]+$/, '').replace(/^out\/?/, '') || 'Main')
  $('media').innerHTML = `
    <div class="bar"><nav class="filters">${['all', 'en', 'id'].map((l) => `<button data-lang="${l}" class="${l === lang ? 'on' : ''}">${l === 'all' ? 'All' : l.toUpperCase()}</button>`).join('')}</nav>
      <span class="note">${shown.length} files</span></div>
    ${[...groups].map(([folder, items]) => `<h2>${esc(folder)} <span class="note">${items.length}</span></h2><div class="grid">${items.map(item).join('')}</div>`).join('')}`
  for (const button of $('media').querySelectorAll('button[data-lang]')) {
    button.onclick = () => { lang = button.dataset.lang; remember('lang', lang); render() }
  }
  for (const button of $('media').querySelectorAll('button[data-text]')) {
    button.onclick = () => copy(button, media.find((m) => m.path === button.dataset.text).text)
  }
  for (const button of $('media').querySelectorAll('button[data-rewrite]')) {
    button.onclick = () => {
      view = 'ai'
      aiMode = 'caption'
      aiShown = ''
      render()
      $('captionask').value = `Rewrite this caption:\n\n${media.find((m) => m.path === button.dataset.rewrite).text}`
    }
  }
  for (const button of $('media').querySelectorAll('button[data-schedule]')) {
    button.onclick = () => queueScheduleFromMedia(current, button.dataset.url, button.dataset.schedule)
  }
}

function item(m) {
  const name = m.path.split('/').pop()
  const size = m.size > 1e6 ? `${(m.size / 1e6).toFixed(1)} MB` : `${Math.ceil(m.size / 1e3)} KB`
  const preview = {
    video: `<video src="${esc(m.url)}#t=0.1" controls playsinline preload="metadata"></video>`,
    image: `<img src="${esc(m.url)}" loading="lazy" alt="">`,
    audio: `<audio src="${esc(m.url)}" controls preload="none"></audio>`,
    text: m.text != null ? `<pre>${esc(m.text)}</pre>` : '',
  }[m.type] ?? ''
  const language = name.match(/[-_.](en|id)([-_.]|$)/)?.[1]
  const copyText = m.text != null ? `<button class="small" data-text="${esc(m.path)}">Copy text</button>` : ''
  const rewrite = m.text != null && name.endsWith('.txt') ? `<button class="small" data-rewrite="${esc(m.path)}">Rewrite with AI</button>` : ''
  const scheduleBtn = m.type === 'video' && m.url
    ? `<button class="small" data-schedule="${esc(m.path)}" data-url="${esc(m.url)}">Schedule</button>`
    : ''
  return `<div class="item"><div class="preview">${preview}</div><div class="info">
    <div><div class="name">${esc(name)}</div>
      <div class="meta">${language ? `<span class="lang">${language.toUpperCase()}</span>` : ''}<span>${m.type} · ${size}</span></div></div>
    <div class="actions"><a class="button small" href="${esc(m.url)}" target="_blank" rel="noopener">Open</a>${copyText}${rewrite}${scheduleBtn}</div></div></div>`
}

// Render: ask the render job in the cloud (cloud/render.mjs) for a project's
// stills or video. A paid render is priced first, and only Approve buys it.

const STATUS = {
  requested: 'Waiting for the job', queued: 'Starting', pricing: 'Checking the price', priced: 'Waiting for approval',
  approved: 'Approved, waiting for the job', rendering: 'Rendering', done: 'Done', failed: 'Failed',
}
let renderForm = null // the action and picks being filled in, kept across snapshots

function watchRenders(project) {
  if (renders.project === project.id) return renderRenders(project)
  renders.unsubscribe?.()
  renders = { project: project.id, list: [], unsubscribe: null }
  renders.unsubscribe = onSnapshot(query(collection(db, 'renders'), where('project', '==', project.id)), (snap) => {
    renders.list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))
    renderRenders(latest(project))
  })
}

function renderRenders(project) {
  const actions = project.renders ?? []
  if (!actions.length) {
    $('render').innerHTML = '<p class="note">No cloud renders for this project yet: rendering stays on the Mac.</p>'
    return
  }
  if (renderForm?.project !== project.id) renderForm = { project: project.id, action: actions[0].label, picks: {} }
  const action = actions.find((a) => a.label === renderForm.action) ?? actions[0]
  const select = (key, title, options, chosen) =>
    `<label class="field">${esc(title)} <select data-pick="${esc(key)}">${options.map((o) => `<option value="${esc(o.value ?? '')}"${(o.value ?? '') === chosen ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`
  const picks = action.pick.map((p, i) => select(i, p.title, p.options, renderForm.picks[i] ?? p.options[0].value ?? ''))
  $('render').innerHTML = `
    <form id="renderform" class="stack">
      <div class="bar">${select('action', 'Render', actions.map((a) => ({ label: a.label, value: a.label })), action.label)}</div>
      <div class="bar">${picks.join('')}</div>
      <div class="bar"><button class="primary">Request</button>
        <span class="note">${action.paid ? 'Priced first: nothing is bought until you approve.' : 'Free: no paid calls.'}</span></div>
    </form>
    ${renders.list.map(renderCard).join('') || '<p class="note">No requests yet.</p>'}`
  for (const el of $('render').querySelectorAll('select[data-pick]')) {
    el.onchange = () => {
      if (el.dataset.pick === 'action') renderForm = { project: project.id, action: el.value, picks: {} }
      else renderForm.picks[el.dataset.pick] = el.value
      renderRenders(latest(project))
    }
  }
  $('renderform').onsubmit = (event) => {
    event.preventDefault()
    const args = action.pick.map((p, i) => renderForm.picks[i] ?? p.options[0].value ?? '').filter(Boolean)
    addDoc(collection(db, 'renders'), { project: project.id, orgId, action: action.label, args, status: 'requested', createdAt: serverTimestamp() })
      .catch((error) => alert(error.message))
  }
  for (const button of $('render').querySelectorAll('button[data-approve]')) {
    button.onclick = () => {
      button.disabled = true
      updateDoc(doc(db, 'renders', button.dataset.approve), { status: 'approved', approvedAt: serverTimestamp() }).catch((error) => alert(error.message))
    }
  }
}

function renderCard(r) {
  const status = STATUS[r.status] ?? r.status
  const chip = r.status === 'done' ? 'ok' : r.status === 'failed' || r.status === 'priced' ? 'warn' : ''
  const price = r.price && !r.price.free
    ? `<p><strong>${r.price.unit === 'dollars' ? `~$${r.price.amount}` : `~${r.price.amount} credits`}${r.price.unknown ? '+' : ''}</strong> for ${r.price.items} new · ${esc(r.price.summary.split('·').pop().trim())}</p>
       <details><summary>What it buys</summary><pre>${esc(r.price.list)}</pre></details>`
    : r.price?.free ? '<p class="note">Everything is cached: free.</p>' : ''
  const approve = r.status === 'priced' ? `<div class="bar"><button class="primary" data-approve="${esc(r.id)}">Approve and render</button></div>` : ''
  const outputs = (r.outputs ?? []).map((o) => item({ ...o, type: /\.mp4$/.test(o.path) ? 'video' : /\.(png|jpg)$/.test(o.path) ? 'image' : /\.wav$/.test(o.path) ? 'audio' : 'file' }))
  return `<article class="post">
    <div class="bar"><strong>${esc(r.action)}</strong><span class="note">${esc((r.args ?? []).join(' · '))}</span>
      <span class="chip ${chip}">${esc(status)}</span><span class="note">${when(r.createdAt)}</span></div>
    ${r.error ? `<p class="note error">${esc(r.error)}</p>` : ''}
    ${price}${approve}
    ${outputs.length ? `<div class="grid">${outputs.join('')}</div>` : ''}
    ${r.log ? `<details><summary>Log</summary><pre>${esc(r.log)}</pre></details>` : ''}
  </article>`
}

// Dashboard: credits (ElevenLabs / fal) and revenue snapshots pushed by
// shared/cloud.mjs account. The page never holds vendor keys.
const num = (n) => Math.round(n ?? 0).toLocaleString('en-US')
const idr = (n) => `Rp ${Math.round(n ?? 0).toLocaleString('id-ID')}`
const usd = (n) => `$${(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const microsToMoney = (micros, currency = 'USD') => {
  const value = (Number(micros) || 0) / 1e6
  if (currency === 'IDR') return idr(value)
  return usd(value)
}
const readBy = (by) => {
  if (!by) return ''
  if (by === 'Mac') return 'read on the Mac'
  if (String(by).startsWith('cloud')) return esc(by)
  return `read by ${esc(by)}`
}
const isStale = (ts) => {
  const ms = ts?.toMillis?.() ?? (typeof ts === 'string' ? Date.parse(ts) : 0)
  return !ms || Date.now() - ms > 864e5
}
const asOfChip = (ts, by) => {
  if (!ts) return ''
  return `<span class="chip ${isStale(ts) ? 'warn' : ''}">As of ${when(ts)}${by ? ` · ${readBy(by)}` : ''}</span>`
}
/** Short date for the glance strip — chips there are too narrow for the full "As of" line. */
const asOfGlance = (ts) => {
  if (!ts) return ''
  const d = ts?.toDate?.() ?? (typeof ts === 'string' || typeof ts === 'number' ? new Date(ts) : null)
  if (!d || Number.isNaN(+d)) return ''
  const label = d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return `<span class="glance-asof${isStale(ts) ? ' stale' : ''}">${esc(label)}</span>`
}
const emptyPanel = (title, body) => `
  <div class="empty-panel">
    <p><strong>${esc(title)}</strong></p>
    <p class="note">${body}</p>
  </div>`
const breakdownList = (rows) => rows?.length
  ? `<ul class="breakdown">${rows.map((r) => `<li><span>${esc(r.label)}</span><strong>${esc(r.value)}</strong></li>`).join('')}</ul>`
  : ''

const syncChip = () => {
  const latest = dash.syncs[0]
  if (!latest) return ''
  const label = latest.status === 'done' ? 'Last sync ok' : latest.status === 'failed' ? 'Sync failed' : `Sync ${latest.status}`
  const cls = latest.status === 'done' ? 'ok' : latest.status === 'failed' || latest.status === 'priced' ? 'warn' : ''
  return `<span class="chip ${cls}">${esc(label)}${latest.createdAt ? ` · ${when(latest.createdAt)}` : ''}</span>`
}

function renderDashboard() {
  const a = dash.account
  if (!a) {
    $('dashboard').innerHTML = `
      <div class="insights">
        <div class="insights-hero">
          <div>
            <h1>Dashboard</h1>
            <p class="lede">Credits and revenue across every project.</p>
          </div>
          <button type="button" class="primary" id="sync-now">Refresh now</button>
        </div>
        ${emptyPanel('Nothing synced yet', 'Press <strong>Refresh now</strong> (cloud sync job) or wait for the 4-hour schedule. The Mac can still run <code>node shared/cloud.mjs account</code>.')}
      </div>`
    $('sync-now').onclick = () => requestSync()
    return
  }
  const calls = [
    ...(a.usage ?? []).map((u) => ({ ...u, where: 'Mac' })),
    ...dash.renders.flatMap((r) => (r.usage ?? []).map((u) => ({ ...u, where: 'Cloud' }))),
  ].sort((x, y) => String(y.at).localeCompare(String(x.at)))
  const resets = a.resetsAt?.toDate?.() ?? (a.resetsAt ? new Date(a.resetsAt) : null)
  const period = resets ? calls.filter((u) => Date.parse(u.at) > resets - 30 * 864e5) : calls
  const spent = {}
  for (const u of period) spent[u.project] = (spent[u.project] ?? 0) + (u.credits ?? 0)
  const usedPct = a.limit ? Math.min(100, (a.used / a.limit) * 100).toFixed(1) : '0'
  const short = (at) => new Date(at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })
  const requests = [...dash.renders].sort((x, y) => (y.createdAt?.seconds ?? Infinity) - (x.createdAt?.seconds ?? Infinity)).slice(0, 20)
  const mid = a.midtrans
  const admob = a.admob
  const appStore = a.appStore
  const playStore = a.playStore
  const creditsLeft = a.limit != null ? num(a.limit - a.used) : '—'
  const falLabel = a.falBalance != null ? usd(a.falBalance) : '—'
  const midLabel = mid?.error ? '—' : mid?.grossIdr != null ? idr(mid.grossIdr) : '—'
  const admobLabel = admob?.error ? '—' : admob?.earningsMicros != null ? microsToMoney(admob.earningsMicros, admob.currency) : '—'
  const appLabel = appStore?.error ? '—' : appStore?.proceeds != null ? usd(appStore.proceeds) : (appStore?.reason ? '—' : '—')
  const playLabel = playStore?.error ? '—' : playStore?.earnings != null ? usd(playStore.earnings) : '—'

  const glance = [
    { label: 'ElevenLabs', value: creditsLeft, unit: 'left', asof: asOfGlance(a.checkedAt) },
    { label: 'fal.ai', value: falLabel, unit: a.falBalance != null ? 'left' : '', asof: asOfGlance(a.falCheckedAt) },
    { label: 'Midtrans', value: midLabel, unit: mid?.periodDays ? `${mid.periodDays}d` : '', asof: asOfGlance(mid?.checkedAt) },
    { label: 'AdMob', value: admobLabel, unit: admob?.periodDays ? `${admob.periodDays}d` : '', asof: asOfGlance(admob?.checkedAt) },
    { label: 'App Store', value: appLabel, unit: appStore?.periodDays ? `${appStore.periodDays}d` : '', asof: asOfGlance(appStore?.checkedAt) },
    { label: 'Play Store', value: playLabel, unit: playStore?.periodDays ? `${playStore.periodDays}d` : '', asof: asOfGlance(playStore?.checkedAt) },
  ]

  const midBody = mid?.error
    ? emptyPanel('Midtrans unavailable', esc(mid.error))
    : mid?.grossIdr != null
      ? `<div class="stat">${idr(mid.grossIdr)} <span>${mid.paidCount ?? 0} paid · ${mid.periodDays}d</span></div>
         ${breakdownList((mid.byProduct ?? []).map((p) => ({ label: p.name || p.slug, value: `${idr(p.grossIdr)} · ${p.count}` })))}
         <p class="note">Dahlunas production orders (Midtrans). ${asOfChip(mid.checkedAt, mid.checkedBy)}</p>`
      : emptyPanel('Midtrans not synced', 'Cloud sync needs datastore.viewer on <code>dah-lunas</code> for the sync job SA. Or run <code>account</code> on the Mac.')

  const admobBody = admob?.error
    ? emptyPanel('AdMob unavailable', `${esc(admob.error)} Seed AdMob secrets via <code>cloud/build.sh</code> after <code>admob-login</code>, then Refresh.`)
    : admob?.earningsMicros != null
      ? `<div class="stat">${microsToMoney(admob.earningsMicros, admob.currency)} <span>est. · ${admob.periodDays}d</span></div>
         ${breakdownList((admob.byApp ?? []).map((p) => ({ label: p.name || p.appId, value: microsToMoney(p.earningsMicros, admob.currency) })))}
         <p class="note">AdMob network report. ${asOfChip(admob.checkedAt, admob.checkedBy)}</p>`
      : emptyPanel('AdMob not connected', 'Run <code>node shared/cloud.mjs admob-login</code> on the Mac once, then <code>cloud/build.sh</code> to seed secrets.')

  const storeCard = (title, snap, setup) => {
    if (snap?.error) return `<article class="metric-card"><div class="bar"><strong>${esc(title)}</strong></div>${emptyPanel('Unavailable', esc(snap.error))}</article>`
    if (snap?.proceeds != null || snap?.earnings != null) {
      const amount = snap.proceeds != null ? usd(snap.proceeds) : usd(snap.earnings)
      return `<article class="metric-card">
        <div class="bar"><strong>${esc(title)}</strong>${snap.checkedAt ? asOfChip(snap.checkedAt, snap.checkedBy) : ''}</div>
        <div class="stat">${amount} <span>${snap.periodDays ? `${snap.periodDays}d` : ''}</span></div>
        ${breakdownList((snap.byApp ?? []).map((p) => ({ label: p.name || p.id, value: usd(p.proceeds ?? p.earnings ?? 0) })))}
        ${snap.note ? `<p class="note">${esc(snap.note)}</p>` : ''}
      </article>`
    }
    if (snap?.note || snap?.reason) {
      return `<article class="metric-card">
        <div class="bar"><strong>${esc(title)}</strong>${snap.checkedAt ? asOfChip(snap.checkedAt, snap.checkedBy) : ''}</div>
        ${emptyPanel('Connected', esc(snap.note || snap.reason))}
      </article>`
    }
    return `<article class="metric-card"><div class="bar"><strong>${esc(title)}</strong></div>${emptyPanel('Not connected', setup)}</article>`
  }

  $('dashboard').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Dashboard</h1>
          <p class="lede">Credits and revenue. Cloud sync every 4 hours — or Refresh now. Connection health lives under Services.</p>
        </div>
        <div class="hero-actions">${syncChip()}<button type="button" class="primary" id="sync-now">Refresh now</button></div>
      </div>
      <div class="glance">
        ${glance.map((g) => `<div class="glance-card">
          <div class="glance-label">${esc(g.label)}</div>
          <div class="stat">${g.value}${g.unit ? ` <span>${esc(g.unit)}</span>` : ''}</div>
          ${g.asof || '<span class="glance-asof">—</span>'}
        </div>`).join('')}
      </div>

      <section>
        <div class="section-head"><h2>Credits</h2><p class="note">ElevenLabs period spend: ${Object.entries(spent).map(([p, c]) => `${esc(p)} ${num(c)}`).join(' · ') || 'nothing yet'}</p></div>
        <div class="metric-grid">
          <article class="metric-card">
            <div class="bar"><strong>ElevenLabs</strong>${asOfChip(a.checkedAt, a.checkedBy)}</div>
            <div class="stat">${creditsLeft} <span>credits left</span></div>
            <div class="meter" role="img" aria-label="${num(a.used)} of ${num(a.limit)} used"><i style="width:${usedPct}%"></i></div>
            <p class="note">${num(a.used)} of ${num(a.limit)} used · resets ${resets ? resets.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '?'} · ${esc(a.tier)} plan</p>
            ${isStale(a.checkedAt) ? '<p class="note">Over a day old — press Refresh now.</p>' : ''}
          </article>
          <article class="metric-card">
            <div class="bar"><strong>fal.ai</strong>${a.falCheckedAt ? asOfChip(a.falCheckedAt, a.falCheckedBy) : ''}</div>
            ${a.falBalance != null
              ? `<div class="stat">${usd(a.falBalance)} <span>${esc(a.falCurrency ?? 'USD')} left</span></div><p class="note">Prepaid balance.</p>`
              : emptyPanel('Not synced', 'The fal key needs the admin scope in Secret Manager, then Refresh.')}
          </article>
        </div>
        <div class="section-head" style="margin-top:20px"><h2>Spending</h2><p class="note">paid ElevenLabs calls</p></div>
        ${calls.length ? `<div class="table wide"><table>
          <thead><tr><th>When</th><th>Where</th><th>Project</th><th>What</th><th>Size</th><th class="r">Estimate</th><th class="r">Charged</th><th class="r">Left</th></tr></thead>
          <tbody>${calls.slice(0, 50).map((u) => `<tr><td>${esc(short(u.at))}</td><td>${u.where}</td><td>${esc(u.project)}</td><td>${esc(u.kind)} ${esc(u.lang ?? '')} ${esc(u.name)}</td>
            <td>${u.chars ? `${u.chars} chars` : `${u.seconds} s`}</td><td class="r">${num(u.estimate)}</td><td class="r">${num(u.credits)}</td><td class="r">${num(u.left)}</td></tr>`).join('')}</tbody>
        </table></div>` : '<p class="note">No paid calls logged yet.</p>'}
        <div class="section-head" style="margin-top:20px"><h2>Cloud renders</h2><p class="note">${dash.renders.length}</p></div>
        ${requests.length ? `<div class="table wide"><table>
          <thead><tr><th>When</th><th>Project</th><th>Render</th><th>Status</th><th class="r">Price</th><th class="r">Charged</th></tr></thead>
          <tbody>${requests.map((r) => `<tr><td>${when(r.createdAt)}</td><td>${esc(r.project)}</td><td>${esc(r.action)} <span class="note">${esc((r.args ?? []).join(' · '))}</span></td>
            <td><span class="chip ${r.status === 'done' ? 'ok' : r.status === 'failed' || r.status === 'priced' ? 'warn' : ''}">${esc(STATUS[r.status] ?? r.status)}</span></td>
            <td class="r">${r.price?.free ? 'free' : r.price ? `${r.price.unit === 'dollars' ? `$${r.price.amount}` : num(r.price.amount)}${r.price.unknown ? '+' : ''}` : ''}</td>
            <td class="r">${r.usage?.length ? num(r.usage.reduce((sum, u) => sum + (u.credits ?? 0), 0)) : ''}</td></tr>`).join('')}</tbody>
        </table></div>` : '<p class="note">No cloud renders yet.</p>'}
      </section>

      <section>
        <div class="section-head"><h2>Revenue</h2><p class="note">last synced period</p></div>
        <div class="metric-grid revenue">
          <article class="metric-card">
            <div class="bar"><strong>Midtrans</strong>${mid?.checkedAt ? asOfChip(mid.checkedAt, mid.checkedBy) : ''}</div>
            ${midBody}
          </article>
          <article class="metric-card">
            <div class="bar"><strong>AdMob</strong>${admob?.checkedAt ? asOfChip(admob.checkedAt, admob.checkedBy) : ''}</div>
            ${admobBody}
          </article>
          ${storeCard('App Store', appStore, 'Seed ASC secrets via <code>cloud/build.sh</code> (from .env), then Refresh.')}
          ${storeCard('Play Store', playStore, 'Seed Play secrets via <code>cloud/build.sh</code>, then Refresh.')}
        </div>
      </section>
    </div>`
  $('sync-now').onclick = () => requestSync()
}

function renderServices() {
  const rows = [...dash.services].sort((a, b) => {
    const kind = String(a.kind).localeCompare(String(b.kind))
    return kind || String(a.name).localeCompare(String(b.name))
  })
  const byKind = {}
  for (const row of rows) {
    const k = row.kind || 'other'
    ;(byKind[k] ??= []).push(row)
  }
  const labels = { vendor: 'Vendors', firebase: 'GCP / Firebase', github: 'GitHub', hosting: 'Hosting', other: 'Other' }
  const statusChip = (s) => {
    const cls = s === 'ok' ? 'ok' : s === 'warn' || s === 'missing' ? 'warn' : s === 'error' ? 'warn' : ''
    return `<span class="chip ${cls}">${esc(s || '—')}</span>`
  }
  $('services').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Services</h1>
          <p class="lede">Connection health for marketing, money and ops. Secrets show age only — never values.</p>
        </div>
        <div class="hero-actions">${syncChip()}<button type="button" class="primary" id="sync-now-services">Refresh now</button></div>
      </div>
      ${rows.length ? Object.entries(labels).filter(([k]) => byKind[k]?.length).map(([kind, label]) => `
        <section>
          <div class="section-head"><h2>${esc(label)}</h2><p class="note">${byKind[kind].length}</p></div>
          <div class="services-grid">
            ${byKind[kind].map((s) => `
              <article class="metric-card service-card">
                <div class="bar"><strong>${esc(s.name)}</strong>${statusChip(s.status)}</div>
                <p class="note">${esc(s.notes || '')}</p>
                <div class="bar">
                  ${s.checkedAt ? asOfChip(s.checkedAt) : ''}
                  ${s.url ? `<a class="chip" href="${esc(s.url)}" target="_blank" rel="noreferrer">Open</a>` : ''}
                </div>
              </article>`).join('')}
          </div>
        </section>`).join('') : emptyPanel('Nothing synced yet', 'Press Refresh now to run the cloud sync job, or wait for the schedule.')}
    </div>`
  const btn = $('sync-now-services')
  if (btn) btn.onclick = () => requestSync()
}

// AI: a chat about the project, captions and video lines. Answers are drafts:
// copy them, or add them to the plan's Drafts section to reach the Mac on pull.

async function busy(form, out, work) {
  const buttons = form.querySelectorAll('button')
  for (const button of buttons) button.disabled = true
  out.hidden = false
  out.classList.remove('error')
  out.textContent = 'Thinking…'
  try {
    await work()
  } catch (error) {
    out.classList.add('error')
    out.textContent = error.message
  } finally {
    for (const button of buttons) button.disabled = false
  }
}

// Puts a draft at the end of the plan's Drafts section, making one if needed.
function addDraft(project, title, body) {
  const lines = (latest(project).plan ?? '').replace(/\s+$/, '').split('\n')
  let at = lines.findIndex((line) => /^##\s+Drafts\s*$/.test(line))
  if (at < 0) lines.push('', '## Drafts', '', 'Made with AI on the web: check every claim against the app before use.')
  else {
    const next = lines.findIndex((line, i) => i > at && /^##\s/.test(line))
    at = next < 0 ? lines.length : next
  }
  const draft = ['', `### ${title} (${new Date().toLocaleDateString('en-GB', { dateStyle: 'medium' })})`, '', body.trim(), '']
  if (at < 0) lines.push(...draft)
  else lines.splice(at, 0, ...draft)
  return savePlan(project, lines.join('\n').replace(/\n+$/, '\n'))
}

function draftButton(button, project, title, body) {
  button.onclick = () => {
    button.disabled = true
    addDraft(project, title, body)
      .then(() => { button.textContent = 'Added to Drafts' })
      .catch((error) => { alert(error.message); button.disabled = false })
  }
}

const fence = (text) => `\`\`\`\n${text.trim()}\n\`\`\``

function renderAI(project) {
  aiShown = `${project.id}/${aiMode}`
  const modes = { chat: 'Chat', caption: 'Caption', lines: 'Video lines' }
  $('ai').innerHTML = `
    <div class="bar"><nav class="filters">${Object.entries(modes).map(([mode, label]) => `<button data-mode="${mode}" class="${mode === aiMode ? 'on' : ''}">${label}</button>`).join('')}</nav>
      <span class="note">Knows this project's plan. Answers are drafts: check them before use.</span></div>
    <div id="aibody"></div>`
  for (const button of $('ai').querySelectorAll('button[data-mode]')) {
    button.onclick = () => { aiMode = button.dataset.mode; remember('aiMode', aiMode); render() }
  }
  ;({ chat: renderChat, caption: renderCaption, lines: renderLines })[aiMode](project)
}

function renderChat(project) {
  const chat = chats.get(project.id) ?? { session: null, messages: [] }
  chats.set(project.id, chat)
  $('aibody').innerHTML = `
    <div id="messages" class="messages"></div>
    <p id="chatout" class="note" hidden></p>
    <form id="chatform" class="ask"><textarea id="chatask" rows="2" placeholder="Ask about ${esc(project.name || project.id)}"></textarea>
      <button class="primary">Send</button></form>
    <div class="bar"><span class="grow"></span><button id="newchat" class="small ghost">New chat</button></div>`
  const show = () => {
    $('messages').innerHTML = chat.messages.map((m, i) => `<div class="message ${m.role}">${m.role === 'model'
      ? `<div class="doc">${markdown(m.text)}</div><div class="actions"><button class="small" data-copy="${i}">Copy</button><button class="small" data-draft="${i}">Add to Drafts</button></div>`
      : esc(m.text)}</div>`).join('')
    for (const button of $('messages').querySelectorAll('button[data-copy]')) button.onclick = () => copy(button, chat.messages[button.dataset.copy].text)
    for (const button of $('messages').querySelectorAll('button[data-draft]')) {
      const i = Number(button.dataset.draft)
      draftButton(button, project, `Chat: ${chat.messages[i - 1]?.text.slice(0, 60) ?? 'answer'}`, chat.messages[i].text)
    }
  }
  show()
  $('chatask').onkeydown = (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) $('chatform').requestSubmit() }
  $('chatform').onsubmit = (event) => {
    event.preventDefault()
    const text = $('chatask').value.trim()
    if (!text) return
    busy($('chatform'), $('chatout'), async () => {
      // The chat sees the plan as it was when it started; New chat picks up edits.
      chat.session ??= await startChat(app, latest(project))
      const result = await chat.session.sendMessage(text)
      chat.messages.push({ role: 'user', text }, { role: 'model', text: result.response.text() })
      $('chatask').value = ''
      $('chatout').hidden = true
      show()
    })
  }
  $('newchat').onclick = () => { chats.delete(project.id); renderChat(project) }
}

function renderCaption(project) {
  const platform = recall('platform') || 'Instagram'
  $('aibody').innerHTML = `
    <form id="captionform" class="stack">
      <label class="field">App <select id="platform">${Object.keys(platforms).map((p) => `<option${p === platform ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
      <textarea id="captionask" rows="5" placeholder="What the post is for (a video, an update, a campaign), or paste a caption to rewrite"></textarea>
      <div class="bar"><button class="primary">Write caption</button></div>
    </form>
    <p id="captionout" class="note" hidden></p>
    <div id="captions" class="grid"></div>`
  $('platform').onchange = () => remember('platform', $('platform').value)
  $('captionform').onsubmit = (event) => {
    event.preventDefault()
    const ask = $('captionask').value.trim()
    const name = $('platform').value
    if (!ask) return
    busy($('captionform'), $('captionout'), async () => {
      const answer = await caption(app, latest(project), name, ask)
      $('captionout').hidden = !answer.note
      $('captionout').textContent = answer.note ?? ''
      $('captions').innerHTML = ['en', 'id'].map((l) => {
        const problems = captionProblems(answer[l] ?? '', platforms[name])
        return `<div class="item"><pre>${esc(answer[l] ?? '')}</pre><div class="info">
          <div class="meta"><span class="lang">${l.toUpperCase()}</span><span>${name}</span>${problems.length
            ? `<span class="chip warn">${esc(problems.join(', '))}</span>`
            : '<span class="chip ok">Fits</span>'}</div>
          <div class="actions"><button class="small" data-copy="${l}">Copy</button><button class="small" data-draft="${l}">Add to Drafts</button></div></div></div>`
      }).join('')
      for (const button of $('captions').querySelectorAll('button[data-copy]')) button.onclick = () => copy(button, answer[button.dataset.copy])
      for (const button of $('captions').querySelectorAll('button[data-draft]')) {
        draftButton(button, project, `${name} caption, ${button.dataset.draft.toUpperCase()}`, fence(answer[button.dataset.draft]))
      }
    })
  }
}

function renderLines(project) {
  $('aibody').innerHTML = `
    <form id="linesform" class="stack">
      <textarea id="linesask" rows="5" placeholder="The video: who it's about, what happens, how long, e.g. a 20-second story of a made-up student who…"></textarea>
      <div class="bar"><button class="primary">Draft lines</button><span class="note">New lines go into a video on the Mac; the Render tab renders what is there.</span></div>
    </form>
    <p id="linesout" class="note" hidden></p>
    <div id="lines"></div>`
  $('linesform').onsubmit = (event) => {
    event.preventDefault()
    const ask = $('linesask').value.trim()
    if (!ask) return
    busy($('linesform'), $('linesout'), async () => {
      const answer = await videoLines(app, latest(project), ask)
      const en = answer.en ?? []
      const id = answer.id ?? []
      const body = `**EN**\n\n${en.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\n**ID**\n\n${id.map((l, i) => `${i + 1}. ${l}`).join('\n')}`
      // An English narrator reads Indonesian "c" as "k": spoken() fixes it on the Mac.
      $('linesout').hidden = !id.some((l) => /c/i.test(l))
      $('linesout').textContent = 'An Indonesian line has a "c": if the narrator says it, check it with check-voice.mjs on the Mac.'
      $('lines').innerHTML = `<article class="doc"><h3>${esc(answer.title || 'Video lines')}</h3>${markdown(body)}</article>
        <div class="bar"><button class="small" id="copylines">Copy</button><button class="small" id="draftlines">Add to Drafts</button></div>`
      $('copylines').onclick = () => copy($('copylines'), body.replace(/\*\*/g, ''))
      draftButton($('draftlines'), project, `Video lines: ${answer.title || 'draft'}`, body)
    })
  }
}

// —— SaaS surfaces (schedule / insights / inbox / connect / billing) ——

function watchSchedule(project) {
  if (schedule.brand === project.id) return
  schedule.unsubscribe?.()
  schedule = { brand: project.id, list: [], unsubscribe: null }
  schedule.unsubscribe = onSnapshot(
    collection(db, 'orgs', orgId, 'brands', project.id, 'scheduledPosts'),
    (snap) => {
      schedule.list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(a.publishAt || '').localeCompare(String(b.publishAt || '')))
      if (view === 'schedule') renderSchedule(project)
    },
    () => { schedule.list = []; if (view === 'schedule') renderSchedule(project) },
  )
}

function watchInsights(project) {
  if (insights.brand === project.id) return
  insights.unsubscribe?.()
  insights = { brand: project.id, list: [], unsubscribe: null }
  insights.unsubscribe = onSnapshot(
    collection(db, 'orgs', orgId, 'brands', project.id, 'insights'),
    (snap) => {
      insights.list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.day || b.id).localeCompare(String(a.day || a.id)))
      if (view === 'insights') renderInsights(project)
    },
    () => { insights.list = []; if (view === 'insights') renderInsights(project) },
  )
}

function watchInbox(project) {
  if (inbox.brand === project.id) return
  inbox.unsubscribe?.()
  inbox = { brand: project.id, list: [], unsubscribe: null }
  inbox.unsubscribe = onSnapshot(
    collection(db, 'orgs', orgId, 'brands', project.id, 'inbox'),
    (snap) => {
      inbox.list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (view === 'inbox') renderInbox(project)
    },
    () => { inbox.list = []; if (view === 'inbox') renderInbox(project) },
  )
}

function watchConnections(project) {
  if (connections.brand === project.id) return
  connections.unsubscribe?.()
  connections = { brand: project.id, map: {}, unsubscribe: null }
  connections.unsubscribe = onSnapshot(
    collection(db, 'orgs', orgId, 'brands', project.id, 'connections'),
    (snap) => {
      connections.map = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))
      if (view === 'connect') renderConnect(project)
    },
    () => { connections.map = {}; if (view === 'connect') renderConnect(project) },
  )
}

async function queueScheduleFromMedia(brandId, mediaUrl, mediaPath) {
  const when = window.prompt('Publish at (local ISO, e.g. 2026-12-23T19:00:00):', new Date(Date.now() + 3600e3).toISOString().slice(0, 19))
  if (!when) return
  const text = window.prompt('Default caption (per-network overrides later in Schedule):', '') ?? ''
  try {
    await ensureBrandStub(brandId)
    await addDoc(collection(db, 'orgs', orgId, 'brands', brandId, 'scheduledPosts'), {
      publishAt: when,
      timezone: 'Asia/Jakarta',
      text,
      captions: Object.fromEntries(NETWORKS.map((n) => [n.id, text])),
      media: [mediaUrl],
      mediaPath: mediaPath || '',
      providers: NETWORKS.map((n) => n.id),
      autoPublish: true,
      approvedAt: new Date().toISOString(),
      status: 'PENDING',
      createdAt: serverTimestamp(),
    })
    view = 'schedule'
    remember('view', view)
    render()
  } catch (error) {
    alert(error.message)
  }
}

async function ensureBrandStub(brandId) {
  const project = projects.find((p) => p.id === brandId)
  await setDoc(doc(db, 'orgs', orgId, 'brands', brandId), {
    name: project?.name || brandId,
    projectId: brandId,
    status: 'active',
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

function renderSchedule(project) {
  const rows = schedule.brand === project.id ? schedule.list : []
  $('schedule').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Schedule</h1>
          <p class="lede">Per-network captions and publish times for ${esc(project.name || project.id)}. Worker: <code>node cloud/posting-worker.mjs</code>.</p>
        </div>
      </div>
      ${rows.length ? rows.map((s) => `
        <article class="post">
          <div class="post-head"><div><div class="name">${esc(s.publishAt || 'unset')}</div>
            <div class="meta"><span>${esc(s.status || 'PENDING')}</span><span>${esc((s.providers || []).join(', '))}</span></div></div>
            <span class="chip">${esc(s.status || 'PENDING')}</span></div>
          <p class="note">${esc((s.text || '').slice(0, 160))}</p>
          ${(s.media || [])[0] ? `<video src="${esc(s.media[0])}" controls playsinline preload="metadata" style="max-height:240px"></video>` : ''}
        </article>`).join('') : emptyPanel('Nothing scheduled', 'Open <strong>Media</strong>, pick a video, press <strong>Schedule</strong>. Or migrate brands with <code>node cloud/migrate-tenancy.mjs</code>.')}
    </div>`
}

function renderInsights(project) {
  const rows = insights.brand === project.id ? insights.list : []
  $('insights').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Insights</h1>
          <p class="lede">Daily metrics per network (48h / 7d once APIs are connected). Refresh: <code>node cloud/insights-worker.mjs</code>.</p>
        </div>
      </div>
      ${rows.length ? rows.map((day) => {
        const nets = day.networks || {}
        const cells = NETWORKS.map((n) => {
          const m = nets[n.id] || {}
          return `<li><span>${esc(n.label)}</span><strong>${esc(String(m.views ?? 0))} views</strong></li>`
        }).join('')
        return `<article class="metric-card"><div class="bar"><strong>${esc(day.day || day.id)}</strong>
          <span class="chip">${esc(day.note ? 'shell' : 'live')}</span></div>
          <ul class="breakdown">${cells}</ul>
          ${day.note ? `<p class="note">${esc(day.note)}</p>` : ''}</article>`
      }).join('') : emptyPanel('No insight days yet', 'Run <code>node cloud/insights-worker.mjs</code> after brands exist under the org.')}
    </div>`
}

function renderInbox(project) {
  const rows = inbox.brand === project.id ? inbox.list : []
  $('inbox').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Inbox</h1>
          <p class="lede">Comments and replies for ${esc(project.name || project.id)}. Sync: <code>node cloud/inbox-worker.mjs</code>.</p>
        </div>
      </div>
      ${rows.length ? rows.map((t) => `
        <article class="post" data-thread="${esc(t.id)}">
          <div class="post-head"><div><div class="name">${esc(t.title || t.id)}</div>
            <div class="meta"><span>${esc(t.network || '')}</span><span>${esc(t.status || '')}</span></div></div>
            ${t.unread ? '<span class="chip warn">Unread</span>' : '<span class="chip ok">Read</span>'}</div>
          <p class="note">${esc(t.body || '')}</p>
          ${t.status === 'pending_oauth' ? '' : `<div class="actions"><button class="small" data-mark="${esc(t.id)}">Mark read</button></div>`}
        </article>`).join('') : emptyPanel('Inbox empty', 'Run the inbox worker after connecting networks.')}
    </div>`
  for (const button of $('inbox').querySelectorAll('button[data-mark]')) {
    button.onclick = () => updateDoc(doc(db, 'orgs', orgId, 'brands', project.id, 'inbox', button.dataset.mark), {
      unread: false,
      updatedAt: new Date().toISOString(),
    }).catch((e) => alert(e.message))
  }
}

function renderConnect(project) {
  const map = connections.brand === project.id ? connections.map : {}
  $('connect').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Connect</h1>
          <p class="lede">OAuth status for ${esc(project.name || project.id)}. Tokens stay in Secret Manager — never in Firestore.</p>
        </div>
      </div>
      <div class="grid">${NETWORKS.map((n) => {
        const c = map[n.id] || { status: 'disconnected' }
        return `<article class="metric-card"><div class="bar"><strong>${esc(n.label)}</strong>
          <span class="chip ${c.status === 'connected' ? 'ok' : 'warn'}">${esc(c.status || 'disconnected')}</span></div>
          <p class="note">${c.account ? esc(c.account) : 'Not connected'}</p>
          <div class="actions"><button class="small" data-net="${esc(n.id)}" data-act="mark">${c.status === 'connected' ? 'Mark disconnected' : 'Mark ready for OAuth'}</button></div>
        </article>`
      }).join('')}</div>
      <p class="note">Full OAuth redirect URLs land in a later deploy once Meta / TikTok / YouTube apps are approved for dogfood test users.</p>
    </div>`
  for (const button of $('connect').querySelectorAll('button[data-net]')) {
    button.onclick = async () => {
      const net = button.dataset.net
      const cur = map[net] || {}
      const next = cur.status === 'connected'
        ? { status: 'disconnected', account: null }
        : { status: 'pending_oauth', account: null, updatedAt: new Date().toISOString() }
      try {
        await ensureBrandStub(project.id)
        await setDoc(doc(db, 'orgs', orgId, 'brands', project.id, 'connections', net), next, { merge: true })
      } catch (e) { alert(e.message) }
    }
  }
}

function renderBilling() {
  const bal = orgDoc?.creditBalance ?? 0
  const signup = PUBLIC_SIGNUP ? 'open' : 'closed (dogfood)'
  $('billing').innerHTML = `
    <div class="insights">
      <div class="insights-hero">
        <div>
          <h1>Billing</h1>
          <p class="lede">Org <code>${esc(orgId)}</code> · plan ${esc(orgDoc?.plan || 'dogfood')} · public signup ${esc(signup)}.</p>
        </div>
      </div>
      <article class="metric-card"><div class="bar"><strong>AI / render credit balance</strong></div>
        <p class="lede">${esc(String(bal))}</p>
        <p class="note">Ledger entries are written by cloud jobs via <code>cloud/credits.mjs</code>. Midtrans seats+credits checkout ships in M5.</p>
      </article>
      <h2>Recent ledger</h2>
      ${credits.list.length
        ? `<ul class="breakdown">${credits.list.map((e) => `<li><span>${esc(e.reason || e.id)}${e.brandId ? ` · ${esc(e.brandId)}` : ''}</span><strong>${esc(String(e.delta ?? ''))}</strong></li>`).join('')}</ul>`
        : emptyPanel('No ledger rows', 'Paid renders and AI usage will append here once jobs call <code>recordCredit</code>.')}
      ${BOOTSTRAP_OWNER_EMAIL ? `<p class="note">Bootstrap owner: ${esc(BOOTSTRAP_OWNER_EMAIL)}. Invites and self-serve orgs wait until M5.</p>` : ''}
    </div>`
}
