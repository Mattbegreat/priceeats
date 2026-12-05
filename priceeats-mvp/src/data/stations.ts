/** 捷運板南線 (BL)、文湖線 (BR) 車站。來源：docs/specs/M11-1a-stations.md 站表 (座標為出入口平均的推導值)。
 *  轉乘站 (忠孝復興 BL15/BR10、南港展覽館 BL23/BR24) 只列一筆，lines 兩條都有。 */
export type LineCode = 'BL' | 'BR';

export interface Station {
  /** 站名 (含「站」字，與站表一致) */
  name: string;
  /** 站碼；轉乘站有兩個 */
  codes: string[];
  lat: number;
  lng: number;
  lines: LineCode[];
}

export const STATIONS: Station[] = [
  // 文湖線 BR
  { name: '動物園站', codes: ['BR01'], lat: 24.998135, lng: 121.579632, lines: ['BR'] },
  { name: '木柵站', codes: ['BR02'], lat: 24.998174, lng: 121.573417, lines: ['BR'] },
  { name: '萬芳社區站', codes: ['BR03'], lat: 24.998581, lng: 121.568409, lines: ['BR'] },
  { name: '萬芳醫院站', codes: ['BR04'], lat: 24.999383, lng: 121.557737, lines: ['BR'] },
  { name: '辛亥站', codes: ['BR05'], lat: 25.005119, lng: 121.557021, lines: ['BR'] },
  { name: '麟光站', codes: ['BR06'], lat: 25.018554, lng: 121.558606, lines: ['BR'] },
  { name: '六張犁站', codes: ['BR07'], lat: 25.023852, lng: 121.552737, lines: ['BR'] },
  { name: '科技大樓站', codes: ['BR08'], lat: 25.026007, lng: 121.543465, lines: ['BR'] },
  { name: '大安站', codes: ['BR09'], lat: 25.033414, lng: 121.542894, lines: ['BR'] },
  { name: '忠孝復興站', codes: ['BL15', 'BR10'], lat: 25.041652, lng: 121.544102, lines: ['BL', 'BR'] },
  { name: '南京復興站', codes: ['BR11'], lat: 25.052016, lng: 121.543489, lines: ['BR'] },
  { name: '中山國中站', codes: ['BR12'], lat: 25.060826, lng: 121.543979, lines: ['BR'] },
  { name: '松山機場站', codes: ['BR13'], lat: 25.063446, lng: 121.551624, lines: ['BR'] },
  { name: '大直站', codes: ['BR14'], lat: 25.079795, lng: 121.546920, lines: ['BR'] },
  { name: '劍南路站', codes: ['BR15'], lat: 25.084802, lng: 121.555541, lines: ['BR'] },
  { name: '西湖站', codes: ['BR16'], lat: 25.082181, lng: 121.566894, lines: ['BR'] },
  { name: '港墘站', codes: ['BR17'], lat: 25.080098, lng: 121.575252, lines: ['BR'] },
  { name: '文德站', codes: ['BR18'], lat: 25.078512, lng: 121.585119, lines: ['BR'] },
  { name: '內湖站', codes: ['BR19'], lat: 25.083690, lng: 121.594439, lines: ['BR'] },
  { name: '大湖公園站', codes: ['BR20'], lat: 25.083785, lng: 121.602294, lines: ['BR'] },
  { name: '葫洲站', codes: ['BR21'], lat: 25.072522, lng: 121.607633, lines: ['BR'] },
  { name: '東湖站', codes: ['BR22'], lat: 25.067146, lng: 121.611386, lines: ['BR'] },
  { name: '南港軟體園區站', codes: ['BR23'], lat: 25.060253, lng: 121.616097, lines: ['BR'] },
  { name: '南港展覽館站', codes: ['BL23', 'BR24'], lat: 25.055090, lng: 121.617612, lines: ['BL', 'BR'] },
  // 板南線 BL
  { name: '頂埔站', codes: ['BL01'], lat: 24.959508, lng: 121.418986, lines: ['BL'] },
  { name: '永寧站', codes: ['BL02'], lat: 24.966863, lng: 121.436334, lines: ['BL'] },
  { name: '土城站', codes: ['BL03'], lat: 24.973209, lng: 121.444370, lines: ['BL'] },
  { name: '海山站', codes: ['BL04'], lat: 24.985674, lng: 121.448901, lines: ['BL'] },
  { name: '亞東醫院站', codes: ['BL05'], lat: 24.998687, lng: 121.452613, lines: ['BL'] },
  { name: '府中站', codes: ['BL06'], lat: 25.008864, lng: 121.459183, lines: ['BL'] },
  { name: '板橋站', codes: ['BL07'], lat: 25.014317, lng: 121.463269, lines: ['BL'] },
  { name: '新埔站', codes: ['BL08'], lat: 25.023206, lng: 121.468220, lines: ['BL'] },
  { name: '江子翠站', codes: ['BL09'], lat: 25.030249, lng: 121.472530, lines: ['BL'] },
  { name: '龍山寺站', codes: ['BL10'], lat: 25.035338, lng: 121.500317, lines: ['BL'] },
  { name: '西門站', codes: ['BL11'], lat: 25.042197, lng: 121.508381, lines: ['BL'] },
  { name: '台北車站', codes: ['BL12'], lat: 25.046778, lng: 121.517707, lines: ['BL'] },
  { name: '善導寺站', codes: ['BL13'], lat: 25.044577, lng: 121.523955, lines: ['BL'] },
  { name: '忠孝新生站', codes: ['BL14'], lat: 25.041813, lng: 121.532760, lines: ['BL'] },
  { name: '忠孝敦化站', codes: ['BL16'], lat: 25.041477, lng: 121.550316, lines: ['BL'] },
  { name: '國父紀念館站', codes: ['BL17'], lat: 25.041347, lng: 121.557578, lines: ['BL'] },
  { name: '市政府站', codes: ['BL18'], lat: 25.041136, lng: 121.566213, lines: ['BL'] },
  { name: '永春站', codes: ['BL19'], lat: 25.040813, lng: 121.575971, lines: ['BL'] },
  { name: '後山埤站', codes: ['BL20'], lat: 25.044753, lng: 121.582245, lines: ['BL'] },
  { name: '昆陽站', codes: ['BL21'], lat: 25.050473, lng: 121.593245, lines: ['BL'] },
  { name: '南港站', codes: ['BL22'], lat: 25.051968, lng: 121.606893, lines: ['BL'] },
];
