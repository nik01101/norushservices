import { Lightbox } from '@/components/tuls/Lightbox';
import { galleryImages } from '@/lib/gallery-images';

export default function GalleryPage() {
  return (
    <div className="container mx-auto py-12 px-4 md:px-6">
      <div className="space-y-4 text-center mb-12">
        <h1 className="text-4xl sm:text-5xl">Our Work</h1>
        <p className="max-w-[900px] mx-auto text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed text-neutral-950">
          A collection of our recently completed projects.
        </p>
      </div>
      <Lightbox images={galleryImages} />
    </div>
  );
}
