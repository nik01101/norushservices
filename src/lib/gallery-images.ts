
import { StaticImageData } from 'next/image';
import img1 from '../img/gallery/1.jpg';
import img2 from '../img/gallery/2.jpg';
import img3 from '../img/gallery/3.jpg';
import img4 from '../img/gallery/4.jpg';
import img5 from '../img/gallery/5.jpg';
import img6 from '../img/gallery/6.jpg';
import img7 from '../img/gallery/7.jpg';
import img8 from '../img/gallery/8.jpg';
import img9 from '../img/gallery/9.jpg';
import img10 from '../img/gallery/10.jpg';
import img11 from '../img/gallery/11.jpg';
import img12 from '../img/gallery/12.jpg';
import img13 from '../img/gallery/13.jpg';
import img14 from '../img/gallery/14.jpg';
import img15 from '../img/gallery/15.jpg';
import img16 from '../img/gallery/16.jpg';
import img17 from '../img/gallery/17.jpg';
import img18 from '../img/gallery/18.jpg';
import img19 from '../img/gallery/19.jpg';
import img20 from '../img/gallery/20.jpg';
import img21 from '../img/gallery/21.jpg';
import img22 from '../img/gallery/22.jpg';
import img23 from '../img/gallery/23.jpg';
import img24 from '../img/gallery/24.jpg';
import img25 from '../img/gallery/25.jpg';
import img26 from '../img/gallery/26.jpg';
import img27 from '../img/gallery/27.jpg';
import img28 from '../img/gallery/28.jpg';
import img29 from '../img/gallery/29.jpg';
import img30 from '../img/gallery/30.jpg';

interface GalleryImage {
  id: number;
  src: StaticImageData;
  alt: string;
  hint: string;
}

export const galleryImages: GalleryImage[] = [
  { id: 1, src: img1, alt: "Loft with brick walls, desks and packing foam during an office furniture job", hint: "office furniture" },
  { id: 2, src: img2, alt: "Three-drawer herringbone wood dresser with a mirror on top", hint: "dresser assembly" },
  { id: 3, src: img3, alt: "Herringbone wood nightstand with one drawer beside a bed", hint: "nightstand assembly" },
  { id: 4, src: img4, alt: "White three-drawer cabinet with a diamond pattern and gold handles", hint: "cabinet assembly" },
  { id: 5, src: img5, alt: "Dark wood ladder desk with shelves and a chair by a window", hint: "desk assembly" },
  { id: 6, src: img6, alt: "White cabinet with black knobs in an apartment hallway", hint: "cabinet assembly" },
  { id: 7, src: img7, alt: "Light wood chest of drawers next to an apartment door", hint: "dresser assembly" },
  { id: 8, src: img8, alt: "Laundry closet with a stacked washer and dryer and white wire shelves", hint: "laundry shelves" },
  { id: 9, src: img9, alt: "Boxed furniture and a rolled rug in an apartment with city views", hint: "boxed furniture" },
  { id: 10, src: img10, alt: "Beige sectional sofa with a chaise, assembly manuals on the seat", hint: "sofa assembly" },
  { id: 11, src: img11, alt: "White oval dining table with its assembly manual on top", hint: "table assembly" },
  { id: 12, src: img12, alt: "Light wood cabinet with four rattan-front doors", hint: "cabinet assembly" },
  { id: 13, src: img13, alt: "Long white dresser with its six drawers open", hint: "dresser assembly" },
  { id: 14, src: img14, alt: "Gray chest of drawers with its assembly manual on top", hint: "dresser assembly" },
  { id: 15, src: img15, alt: "Moving boxes and blue bags stacked in a living room", hint: "moving boxes" },
  { id: 16, src: img16, alt: "Open moving truck with bins and furniture inside on a city street", hint: "moving truck" },
  { id: 17, src: img17, alt: "Navy blue tufted sofa in front of a sunny window", hint: "sofa" },
  { id: 18, src: img18, alt: "White bed with a built-in nightstand under a green wall mural", hint: "bed frame" },
  { id: 19, src: img19, alt: "Navy hutch with open shelves and a wine rack, next to its assembly manual", hint: "hutch assembly" },
  { id: 20, src: img20, alt: "Navy hutch with a wood counter, open shelves and a wine rack", hint: "hutch assembly" },
  { id: 21, src: img21, alt: "Boxes, storage bins and white furniture loaded inside a moving truck", hint: "loaded truck" },
  { id: 22, src: img22, alt: "Bedroom with a low bed, round side tables and table lamps", hint: "bedroom furniture" },
  { id: 23, src: img23, alt: "White kitchen island with a wood top, set against a wall", hint: "kitchen island" },
  { id: 24, src: img24, alt: "Close-up of a white kitchen island with its assembly manual", hint: "kitchen island" },
  { id: 25, src: img25, alt: "Assembly manual held in front of a finished white kitchen island", hint: "kitchen island" },
  { id: 26, src: img26, alt: "Light wood dresser with rattan drawer fronts and gold handles", hint: "dresser assembly" },
  { id: 27, src: img27, alt: "Flat-screen TV mounted on a white wall", hint: "tv mounting" },
  { id: 28, src: img28, alt: "White changing table with three drawers", hint: "changing table" },
  { id: 29, src: img29, alt: "Green desk with a drawer unit below a framed poster on the wall", hint: "desk assembly" },
  { id: 30, src: img30, alt: "Living room with a wall-mounted TV, an orange sofa and a lounge chair", hint: "tv mounting" }
];
