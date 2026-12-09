'use client'

import {
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState
} from 'react'

const STORAGE_KEY = 'tc_lesson_sidebar'

export const SIDEBAR_MIN_WIDTH = 280
export const SIDEBAR_MAX_WIDTH = 520
export const SIDEBAR_DEFAULT_WIDTH = 360

/** Releasing the handle this far past the minimum collapses the pane. */
const COLLAPSE_AT = SIDEBAR_MIN_WIDTH - 72
/** The pane never takes more than this share of the viewport. */
const MAX_VIEWPORT_SHARE = 0.42
const KEYBOARD_STEP = 16
const KEYBOARD_STEP_LARGE = 64

interface StoredState {
	width: number
	isCollapsed: boolean
}

const clamp = (value: number, max: number) =>
	Math.min(Math.max(Math.round(value), SIDEBAR_MIN_WIDTH), max)

const availableMax = () =>
	typeof window === 'undefined'
		? SIDEBAR_MAX_WIDTH
		: Math.max(
				SIDEBAR_MIN_WIDTH,
				Math.min(
					SIDEBAR_MAX_WIDTH,
					window.innerWidth * MAX_VIEWPORT_SHARE
				)
			)

/** Storage is unavailable in private mode, so every access stays optional. */
function readStored(): StoredState | null {
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY)
		if (!raw) return null

		const parsed = JSON.parse(raw) as Partial<StoredState>
		if (
			typeof parsed.width !== 'number' ||
			!Number.isFinite(parsed.width)
		) {
			return null
		}

		return {
			width: clamp(parsed.width, availableMax()),
			isCollapsed: Boolean(parsed.isCollapsed)
		}
	} catch {
		return null
	}
}

function writeStored(state: StoredState) {
	try {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
	} catch {
		// A full or blocked storage must not break resizing
	}
}

export function useLessonSidebar() {
	const [width, setWidth] = useState(SIDEBAR_DEFAULT_WIDTH)
	const [isCollapsed, setIsCollapsed] = useState(false)
	const [isResizing, setIsResizing] = useState(false)
	/** Animations start only after the stored size is in place. */
	const [isAnimated, setIsAnimated] = useState(false)
	const [willCollapse, setWillCollapse] = useState(false)

	const paneRef = useRef<HTMLElement>(null)
	const widthRef = useRef(width)
	const maxRef = useRef(SIDEBAR_MAX_WIDTH)

	const commit = useCallback((next: number, collapsed: boolean) => {
		widthRef.current = next
		setWidth(next)
		setIsCollapsed(collapsed)
		writeStored({ width: next, isCollapsed: collapsed })
	}, [])

	useEffect(() => {
		maxRef.current = availableMax()

		const stored = readStored()
		if (stored) {
			widthRef.current = stored.width
			setWidth(stored.width)
			setIsCollapsed(stored.isCollapsed)
		}

		// One frame later, so the restored width lands without animating
		const frame = requestAnimationFrame(() => setIsAnimated(true))
		return () => cancelAnimationFrame(frame)
	}, [])

	useEffect(() => {
		const handleResize = () => {
			maxRef.current = availableMax()

			if (widthRef.current > maxRef.current) {
				const next = clamp(widthRef.current, maxRef.current)
				widthRef.current = next
				setWidth(next)
			}
		}

		window.addEventListener('resize', handleResize)
		return () => window.removeEventListener('resize', handleResize)
	}, [])

	const beginResize = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const pane = paneRef.current
			if (event.button !== 0 || !pane) return

			event.preventDefault()

			const handle = event.currentTarget
			const startX = event.clientX
			const startWidth = isCollapsed
				? SIDEBAR_MIN_WIDTH
				: widthRef.current

			let frame = 0
			let nextWidth = startWidth
			let shouldCollapse = false

			handle.setPointerCapture(event.pointerId)
			setIsResizing(true)
			document.body.style.cursor = 'col-resize'
			document.body.style.userSelect = 'none'

			const handleMove = (moveEvent: globalThis.PointerEvent) => {
				const raw = startWidth + (moveEvent.clientX - startX)

				shouldCollapse = raw < COLLAPSE_AT
				nextWidth = clamp(raw, maxRef.current)
				setWillCollapse(shouldCollapse)

				if (frame) return

				// One DOM write per frame keeps dragging smooth on long programs
				frame = requestAnimationFrame(() => {
					frame = 0
					pane.style.setProperty('--pane-width', `${nextWidth}px`)
				})
			}

			const finish = () => {
				handle.removeEventListener('pointermove', handleMove)
				cancelAnimationFrame(frame)

				document.body.style.removeProperty('cursor')
				document.body.style.removeProperty('user-select')
				setIsResizing(false)
				setWillCollapse(false)

				commit(nextWidth, shouldCollapse)
			}

			handle.addEventListener('pointermove', handleMove)
			handle.addEventListener('pointerup', finish, { once: true })
			handle.addEventListener('pointercancel', finish, { once: true })
		},
		[commit, isCollapsed]
	)

	const resizeBy = useCallback(
		(delta: number) => {
			if (isCollapsed) {
				if (delta > 0) commit(widthRef.current, false)
				return
			}

			const next = clamp(widthRef.current + delta, maxRef.current)

			if (
				delta < 0 &&
				next === SIDEBAR_MIN_WIDTH &&
				widthRef.current === SIDEBAR_MIN_WIDTH
			) {
				commit(next, true)
				return
			}

			commit(next, false)
		},
		[commit, isCollapsed]
	)

	const handleKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLElement>) => {
			const step = event.shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP

			switch (event.key) {
				case 'ArrowLeft':
					event.preventDefault()
					resizeBy(-step)
					break
				case 'ArrowRight':
					event.preventDefault()
					resizeBy(step)
					break
				case 'Home':
					event.preventDefault()
					commit(SIDEBAR_MIN_WIDTH, false)
					break
				case 'End':
					event.preventDefault()
					commit(clamp(SIDEBAR_MAX_WIDTH, maxRef.current), false)
					break
				case 'Enter':
				case ' ':
					event.preventDefault()
					commit(widthRef.current, !isCollapsed)
					break
			}
		},
		[commit, isCollapsed, resizeBy]
	)

	const toggle = useCallback(
		() => commit(widthRef.current, !isCollapsed),
		[commit, isCollapsed]
	)

	const reset = useCallback(
		() => commit(clamp(SIDEBAR_DEFAULT_WIDTH, maxRef.current), false),
		[commit]
	)

	return {
		paneRef,
		width,
		isCollapsed,
		isResizing,
		isAnimated,
		willCollapse,
		beginResize,
		handleKeyDown,
		toggle,
		reset
	}
}
