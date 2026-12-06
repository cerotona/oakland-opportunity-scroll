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
