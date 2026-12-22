'use client';
import {MapContainer,TileLayer,CircleMarker,Tooltip} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type {FoodView,LatLng} from '@/types';

export default function LunchMap({v,start,origin,large}:{v:FoodView;start:LatLng;origin:string;large:boolean}){
  const a:[number,number]=[start.lat,start.lng], b:[number,number]=[v.restaurant.latitude,v.restaurant.longitude];
  return <MapContainer bounds={[a,b]} boundsOptions={{padding:[60,32],maxZoom:17}}
    zoomControl={large} scrollWheelZoom={false} dragging={large} touchZoom={large} doubleClickZoom={large}
    style={{height:large?320:152,width:'100%',zIndex:0,borderRadius:15,background:'#e7efe9'}}>
    <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'/>
    <CircleMarker center={a} radius={9} pathOptions={{color:'white',weight:3,fillColor:'#2764cf',fillOpacity:1}}>
      <Tooltip direction="left" permanent>{origin==='目前位置'?'我':'起點'}</Tooltip></CircleMarker>
    <CircleMarker center={b} radius={8} pathOptions={{color:'white',weight:2,fillColor:'#006344',fillOpacity:1}}>
      <Tooltip direction="right" permanent>店家</Tooltip></CircleMarker>
  </MapContainer>
}
