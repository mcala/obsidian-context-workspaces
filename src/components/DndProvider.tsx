// ABOUTME: Drag-and-drop context wrapper using @dnd-kit for space reordering.
// Provides sortable context and collision detection for the sidebar space list.
import type { DragEndEvent } from '@dnd-kit/core';
import { closestCenter, DndContext } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type React from 'react';

interface DndProviderProps {
	children: React.ReactNode;
	onDragEnd?: (event: DragEndEvent) => void;
	items?: string[];
}

export const DndProvider: React.FC<DndProviderProps> = ({ children, onDragEnd, items = [] }) => {
	const handleDragEnd = (event: DragEndEvent) => {
		const { active, over } = event;

		if (active.id !== over?.id) {
			onDragEnd?.(event);
		}
	};

	return (
		<DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
			<SortableContext items={items} strategy={verticalListSortingStrategy}>
				{children}
			</SortableContext>
		</DndContext>
	);
};
