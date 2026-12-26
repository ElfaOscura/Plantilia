import { Building2, Compass, LucideProps, Sprout } from 'lucide-react';
import { Category } from '../types';

export const CATEGORY_ICONS = { 'mi-jardin': Sprout, ciudad: Building2, lugar: Compass };

export default function CategoryIcon({ id, ...props }: { id: Category } & LucideProps) {
  const Icon = CATEGORY_ICONS[id];
  return <Icon size={18} aria-hidden {...props} />;
}
