'use client';

import { EditorContent, Extension, useEditor } from '@tiptap/react';
import type { Editor, JSONContent } from '@tiptap/react';
import type { ReactNode } from 'react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import { FontSize, TextStyle } from '@tiptap/extension-text-style';
import {
  AlignCenter, AlignStartVertical, Bold, ChevronsUpDown,
  IndentDecrease, IndentIncrease, Italic, List, ListOrdered, Quote,
  Redo2, Strikethrough, Underline, Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const placeholder = 'Type Your Reply...';
const sizes = [11, 13, 16, 20, 24, 32];
const alignments = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
  { value: 'justify', label: 'Justify' },
];
const controlClass = 'grid h-8 w-9 shrink-0 place-items-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 aria-pressed:bg-zinc-100 aria-pressed:text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-40';
const groupClass = 'flex items-center gap-1 border-l border-zinc-200 px-1.5 first:border-l-0';

const ParagraphIndent = Extension.create({
  name: 'paragraphIndent',
  addGlobalAttributes() {
    return [{
      types: ['paragraph'],
      attributes: {
        indent: {
          default: 0,
          parseHTML: (element: HTMLElement) =>
            Math.min(6, Math.max(0, Math.round((parseFloat(element.style.marginLeft) || 0) / 24))),
          renderHTML: ({ indent }) => indent ? { style: `margin-left: ${indent * 24}px` } : {},
        },
      },
    }];
  },
});

function changeIndent(editor: Editor, direction: 1 | -1) {
  const chain = editor.chain().focus();

  if (editor.isActive('listItem')) {
    return (direction === 1 ? chain.sinkListItem('listItem') : chain.liftListItem('listItem')).run();
  }

  return chain.command(({ tr }) => {
    const { from, to } = tr.selection;
    tr.doc.nodesBetween(from, to, (node, position) => {
      if (node.type.name === 'paragraph') {
        const indent = Math.min(6, Math.max(0, node.attrs.indent + direction));
        if (indent !== node.attrs.indent) tr.setNodeAttribute(position, 'indent', indent);
      }
    });
    return true;
  }).run();
}

interface ToolbarButtonProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}

function ToolbarButton({ label, icon: Icon, onClick, pressed, disabled }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={controlClass}
    >
      <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />
    </button>
  );
}

function ToolbarSelect({ label, icon, value, options, onChange }: {
  label: string;
  icon: ReactNode;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-zinc-600 hover:bg-zinc-100 focus-within:outline focus-within:outline-2 focus-within:outline-emerald-700">
      {icon}
      <ChevronsUpDown aria-hidden="true" className="h-3 w-3" />
      <select
        aria-label={label}
        title={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export interface ReplyBody {
  text: string;
  html: string;
}

export function ReplyEditor({ initialContent, onChange }: {
  initialContent?: string | JSONContent;
  onChange: (body: ReplyBody) => void;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    content: initialContent,
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        link: false,
        trailingNode: false,
      }),
      Placeholder.configure({ placeholder }),
      TextStyle,
      FontSize,
      TextAlign.configure({ types: ['paragraph'] }),
      ParagraphIndent,
    ],
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Reply',
        'aria-multiline': 'true',
        'aria-placeholder': placeholder,
        class: 'reply-content min-h-7 cursor-text outline-none',
      },
    },
    onUpdate: ({ editor }) => {
      const { doc } = editor.state;
      onChange({
        text: doc.textBetween(0, doc.content.size, '\n', '\n'),
        html: editor.getHTML(),
      });
    },
  });

  if (!editor) return <div className="mb-3 min-h-7 text-sm text-zinc-500">{placeholder}</div>;

  const currentSize = editor.getAttributes('textStyle').fontSize;
  const activeSize = sizes.some((size) => `${size}px` === currentSize) ? currentSize : '13px';
  const run = () => editor.chain().focus();

  return (
    <>
      <EditorContent editor={editor} className="mb-3" />
      <div role="group" aria-label="Reply formatting" className="mb-4 flex w-fit max-w-full cursor-default select-none flex-wrap items-center gap-y-1 rounded-2xl bg-white px-1 py-1 sm:rounded-full">
        <div className={groupClass}>
          <ToolbarButton label="Undo" icon={Undo2} disabled={!editor.can().undo()} onClick={() => run().undo().run()} />
          <ToolbarButton label="Redo" icon={Redo2} disabled={!editor.can().redo()} onClick={() => run().redo().run()} />
        </div>
        <div className={groupClass}>
          <ToolbarSelect label="Text size" value={activeSize}
            icon={<span aria-hidden="true" className="flex items-baseline text-xl leading-none">T<span className="text-sm">T</span></span>}
            options={sizes.map((size) => ({ value: `${size}px`, label: `${size} px` }))}
            onChange={(value) => run().setFontSize(value).run()} />
        </div>
        <div className={groupClass}>
          <ToolbarButton label="Bold" icon={Bold} pressed={editor.isActive('bold')} onClick={() => run().toggleBold().run()} />
          <ToolbarButton label="Italic" icon={Italic} pressed={editor.isActive('italic')} onClick={() => run().toggleItalic().run()} />
          <ToolbarButton label="Underline" icon={Underline} pressed={editor.isActive('underline')} onClick={() => run().toggleUnderline().run()} />
        </div>
        <div className={groupClass}>
          <ToolbarSelect label="Alignment" value={editor.getAttributes('paragraph').textAlign || 'left'}
            icon={<AlignCenter aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />}
            options={alignments} onChange={(value) => run().setTextAlign(value).run()} />
        </div>
        <div className={groupClass}>
          <ToolbarButton label="Numbered list" icon={ListOrdered} pressed={editor.isActive('orderedList')} onClick={() => run().toggleOrderedList().run()} />
          <ToolbarButton label="Bulleted list" icon={List} pressed={editor.isActive('bulletList')} onClick={() => run().toggleBulletList().run()} />
          <ToolbarButton label="Increase indent" icon={IndentIncrease} onClick={() => changeIndent(editor, 1)} />
          <ToolbarButton label="Decrease indent" icon={IndentDecrease} onClick={() => changeIndent(editor, -1)} />
          <ToolbarButton label="Quote" icon={Quote} pressed={editor.isActive('blockquote')} onClick={() => run().toggleBlockquote().run()} />
          <ToolbarButton label="Align left" icon={AlignStartVertical} onClick={() => run().setTextAlign('left').run()} />
        </div>
        <div className={groupClass}>
          <ToolbarButton label="Strikethrough" icon={Strikethrough} pressed={editor.isActive('strike')} onClick={() => run().toggleStrike().run()} />
        </div>
      </div>
    </>
  );
}
