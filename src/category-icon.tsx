import { BookOpen, GitBranch, Globe2, Layers, LockKeyhole, Shapes, Terminal } from "lucide-react";
import { getCategory } from "./note-model";

const icons = { book: BookOpen, branch: GitBranch, globe: Globe2, layers: Layers, lock: LockKeyhole, grid: Shapes, terminal: Terminal };

export function CategoryIcon({ name, size = 21 }: { name: string; size?: number }) {
  const category = getCategory(name);
  const Icon = icons[category.icon];
  return <span className={"category-icon tone-" + category.tone}><Icon size={size} aria-hidden="true" /></span>;
}
