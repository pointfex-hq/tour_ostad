'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '@/lib/api-client';
type Story={name:string;location:string;quote:string;portrait?:string;rating?:number};
type Content={testimonials?:Story[];completedTours?:number;travellers?:number};
export function TravellerStories({bn}:{bn:boolean}){
 const [content,setContent]=useState<Content>({});
 const [index,setIndex]=useState(0);
 useEffect(()=>{
   let active=true;
   apiFetch<Content>('/cms/public/about?lang='+(bn?'bn':'en')).then(data=>{if(active){setContent(data || {});setIndex(0)}}).catch(()=>{if(active)setContent({})});
   return ()=>{active=false};
 },[bn]);
 const stories=content.testimonials || [];
 const story=stories[index];
 return <>{story && <section className="panel"><h2>{bn?'ভ্রমণকারীদের কথা':'Traveller stories'}</h2>
 {story.portrait && <img width="64" height="64" src={story.portrait} alt=""/>}
 <blockquote>{story.quote}</blockquote><p>{story.name} · {story.location} {story.rating && '★ '+story.rating}</p>
 {stories.length>1 && <div><button className="outline-button" onClick={()=>setIndex((index+stories.length-1)%stories.length)}>{bn?'আগেরটি':'Previous'}</button> <button className="outline-button" onClick={()=>setIndex((index+1)%stories.length)}>{bn?'পরেরটি':'Next'}</button></div>}</section>}
 {typeof content.travellers==='number' && <p>{content.travellers.toLocaleString(bn?'bn':'en')} {bn?'জন ভ্রমণকারী':'travellers'}</p>}
 {typeof content.completedTours==='number' && <p>{content.completedTours.toLocaleString(bn?'bn':'en')} {bn?'টি সম্পন্ন ভ্রমণ':'completed tours'}</p>}</>;
}
