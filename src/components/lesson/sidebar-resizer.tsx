'use client'

import type { KeyboardEvent, PointerEvent } from 'react'

import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from '@/hooks/useLessonSidebar'

import { cn } from '@/lib/utils'

interface SidebarResizerProps {
	width: number
	isResizing: boolean
	willCollapse: boolean
	controls: string
	onPointerDown: (event: PointerEvent<HTMLElement>) => void
	onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
	onDoubleClick: () => void
}

export function SidebarResizer({
	width,
	isResizing,
	willCollapse,
	controls,
	onPointerDown,
	onKeyDown,
	onDoubleClick
}: SidebarResizerProps) {
	return (
		<div
			role='separator'
			tabIndex={0}
			aria-orientation='vertical'
			aria-label='Ширина программы курса'
			aria-controls={controls}
			aria-valuenow={width}
			aria-valuemin={SIDEBAR_MIN_WIDTH}
			aria-valuemax={SIDEBAR_MAX_WIDTH}
			onPointerDown={onPointerDown}
			onKeyDown={onKeyDown}
			onDoubleClick={onDoubleClick}
			title='Потяните, чтобы изменить ширину. Двойной клик - сбросить'
			className={cn(
				'group absolute inset-y-0 -right-1.5 z-20 hidden w-3 cursor-col-resize touch-none select-none lg:block',
				'focus-visible:outline-none'
			)}
		>
			{/* The visible line is thinner than the area the pointer can grab */}
			<span
				aria-hidden='true'
				className={cn(
					'absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full transition-colors duration-150',
					'group-hover:bg-primary/70 group-focus-visible:bg-primary',
					isResizing && 'bg-primary',
					willCollapse && 'bg-destructive group-hover:bg-destructive'
				)}
			/>
		</div>
	)
}
