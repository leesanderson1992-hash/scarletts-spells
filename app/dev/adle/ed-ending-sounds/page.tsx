import {notFound} from 'next/navigation';
import {canOpenAdleDesignPreview} from '@/lib/adle/design-preview-access';
import {EdPreview} from './preview';
export const dynamic='force-dynamic';
export default function Page(){if(!canOpenAdleDesignPreview())notFound();return <EdPreview/>;}
