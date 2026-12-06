const photos={
  laney:{label:'Laney College campus',file:'laney.webp',author:'NeoBatfreak',source:'Laney_College_campus_buildings.jpg',license:'CC BY-SA 4.0',code:'licenses/by-sa/4.0',position:'50% 43%'},
  garden:{label:'Temescal Community Garden',file:'garden.webp',author:'Mx. Granger',source:'Temescal_Community_Garden.jpg',license:'CC0 1.0',code:'publicdomain/zero/1.0',position:'50% 53%'},
  city:{label:'Oakland City Hall',file:'city-hall.webp',author:'Sharon Hahn Darlin',source:'Oakland_City_Hall_near_City_Center.jpg',license:'CC BY 2.0',code:'licenses/by/2.0',position:'50% 52%'},
  lake:{label:'Lake Merritt in Oakland',file:'lake-merritt.webp',author:'AliceChAragon',source:'Lake_Merrit._Oakland,_Ca.jpg',license:'CC BY-SA 4.0',code:'licenses/by-sa/4.0',position:'50% 58%'},
};
const imagesByListing={
  'oakland-promise-2027':'laney',calkids:'laney','promise-great-expectations':'laney',
  yep:'garden','team-oakland':'garden',
  'oakland-summer':'city','oakland-recreation-aide':'city',
  'east-bay-parks-jobs':'lake',
};
export function listingPhotoHTML(id, path = (file) => './photos/'+file) {
  if (!Object.hasOwn(imagesByListing,id)) return '';
  const p=photos[imagesByListing[id]];
  return `<figure class="listing-photo"><img alt="${p.label}" src="${path(p.file)}" loading="lazy" decoding="async" style="object-position:${p.position}"><figcaption>Oakland context photo: ${p.label}. <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.source)}" target="_blank" rel="noopener noreferrer">${p.author}</a> · <a href="https://creativecommons.org/${p.code}/" target="_blank" rel="noopener noreferrer">${p.license}</a> · resized; display cropped</figcaption></figure>`;
}

const internshipArt = {
  'ymha-2027':['mental-health.svg','Mental health mentorship illustration','Illustration: Opportunity Scroll'],
  'oakland-zoo-teen-guides':['zoo-heron.webp','Heron on the Oakland Zoo program page','Photo: Oakland Zoo'],
  'ross-business-2027':['business.svg','Business presentation illustration','Illustration: Opportunity Scroll'],

  'kaiser-kp-launch-2027': ['kaiser.png', 'Kaiser Permanente wordmark', 'Image: Kaiser Permanente'],
  'ucsf-ssrp-2027': ['ucsf.png', 'UCSF Summer Student Research Program logo', 'Image: UCSF'],
  'berkeley-lab-einr-2027': ['lab.svg', 'Laboratory illustration', 'Illustration: Opportunity Scroll'],
  ebmud: ['water.svg', 'Water drop illustration', 'Illustration: Opportunity Scroll'],
  'youth-beat': ['media.svg', 'Video camera illustration', 'Illustration: Opportunity Scroll'],
  'new-door': ['career.svg', 'Briefcase illustration', 'Illustration: Opportunity Scroll'],
  curyj: ['community.svg', 'Community illustration', 'Illustration: Opportunity Scroll'],
};
const moreContext = {trybe:'garden','rising-sun':'lake','oakland-lifeguard':'lake','oakland-sports-official':'lake'};
export function swipeCoverHTML(item, eager = false) {
  const context = imagesByListing[item.id] ?? moreContext[item.id];
  // IDs and file names below are from trusted local maps, not counselor-entered text.
  if (context && !item.counselorId) {
    const p = photos[context];
    return `<figure class="swipe-cover"><img alt="${p.label}" src="./photos/${p.file}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" style="object-position:${p.position}"><figcaption>Context photo: ${p.label} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.source)}" target="_blank" rel="noopener noreferrer">${p.author}</a> · <a href="https://creativecommons.org/${p.code}/" target="_blank" rel="noopener noreferrer">${p.license}</a> · cropped</figcaption></figure>`;
  }
  const ownArt = Object.hasOwn(internshipArt,item.id) && !item.counselorId ? internshipArt[item.id] : null;
  const [file, alt, credit] = ownArt ?? ['career.svg', 'Opportunity illustration', 'Illustration: Opportunity Scroll'];
  return `<figure class="swipe-cover ${file.endsWith('.png') ? 'swipe-logo' : ''}"><img alt="${alt}" src="./opportunity-media/${file}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"><figcaption>${credit}</figcaption></figure>`;
}
