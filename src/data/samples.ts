import type { SamplePhoto } from '../types/enhancer';

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'portrait',
    title: 'بورتريه ضوء نهاري',
    category: 'بورتريه',
    src: '/src/assets/images/sample_portrait_light_1798306344950.jpg',
    note: 'حماية ملامح الوجه وملمس البشرة الطبيعي',
  },
  {
    id: 'twilight',
    title: 'زقاق عند الغسق',
    category: 'إضاءة ليلية',
    src: '/src/assets/images/sample_street_twilight_1798306343661.jpg',
    note: 'تقليل تشويش الليل وموازنة الفوانيس',
  },
  {
    id: 'coast',
    title: 'مقهى على الميناء',
    category: 'مناظر طبيعية',
    src: '/src/assets/images/sample_coast_cafe_1798306344294.jpg',
    note: 'HDR خفيف وألوان دافئة للبحر والسماء',
  },
];
