"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import React, { useId } from "react";

/**
 * Reusable Apple-style drag-and-drop vertical list powered by @dnd-kit.
 * Supports mouse, touch (with touch-action none on the grip handle so page
 * scrolling never conflicts on smartphones), and keyboard reordering.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  handleLabel = "Reorder",
  className = "divide-y divide-[var(--separator)]",
  renderItem,
}: {
  items: readonly T[];
  onReorder: (nextItems: T[]) => void;
  handleLabel?: string;
  className?: string;
  renderItem: (item: T, dragHandle: React.ReactNode) => React.ReactNode;
}) {
  const dndId = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((x) => x.id === active.id);
    const newIndex = items.findIndex((x) => x.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onReorder(arrayMove([...items], oldIndex, newIndex));
  };

  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map((x) => x.id)} strategy={verticalListSortingStrategy}>
        <div className={className}>
          {items.map((item) => (
            <SortableRow key={item.id} id={item.id} handleLabel={handleLabel}>
              {(handle) => renderItem(item, handle)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({
  id,
  handleLabel,
  children,
}: {
  id: string;
  handleLabel: string;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition ?? "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)",
    zIndex: isDragging ? 30 : undefined,
    position: isDragging ? "relative" : undefined,
  };

  const handle = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      data-dnd-handle="true"
      aria-label={handleLabel}
      {...attributes}
      {...listeners}
      className="pressable touch-none p-1.5 -ml-1 rounded-xl text-[var(--muted)]/60 hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-grab active:cursor-grabbing shrink-0"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={
        isDragging
          ? "liquid-glass rounded-2xl ring-2 ring-[var(--accent)]/35 scale-[1.015]"
          : ""
      }
    >
      {children(handle)}
    </div>
  );
}
