// =====================================================================
// 配色表：改颜色、加新配色，只改这个文件
// ---------------------------------------------------------------------
// 每一套配色是下面数组里的一个 { ... }。
// 打开网页时，网址末尾的 ?theme=编号 决定用哪一套；不写就用第一套。
// 例：.../?theme=pink-green
//
// 加新配色的办法：整段复制一套现有配色，改 id、name 和颜色即可。
// 改完运行 node tools/check.mjs 自查，全部通过再发布。
//
// 字段说明（颜色一律写成 #RRGGBB 六位格式）：
//   id        网址里用的编号，只能用小写英文字母、数字和连字符，不能重复
//   name      显示在页面上的中文名
//   acc acc2  界面主色和点缀色：标题渐变、按钮边框、倒计时
//   bg        页面加载前的底色
//   sky       天空三层颜色：[顶部, 中间, 地平线]
//   aur       极光：[颜色1, 颜色2, 亮度]，亮度 0 表示没有极光，1 为最亮
//   moon      月亮颜色
//   ground    雪地：[中心亮色, 边缘暗色]
//   leaf      树叶粒子颜色，可以写多个，随机取用
//   gain      树叶整体亮度，可不写，默认 1；树太亮发白就调小
//   garland   缠绕灯带颜色
//   orn       彩球颜色
//   star      树顶星星颜色
//   fx        烟花、星尘、流星的颜色
//   snow      雪花颜色
//   shape     点击夜空的烟花形状，只能是 'snow' 雪花、'heart' 爱心、'star' 五角星
//   kind      小粒子形状，只能是 0 圆点、1 十字星光、3 六角雪花、4 爱心
//   meteor    平均每隔几秒一颗流星，数字越小越多
//   rise      地面往上飘的粒子：kind 形状同上，rate 每秒几个，size 大小
//   deer      驯鹿：body 身体、dark 暗部、light 肚皮和斑点、antler 鹿角、
//             scarf 围巾、nose 鼻子、hoof 蹄子、glow 外发光（可写 rgba）
//   sleigh    雪橇和圣诞老人：sleigh 雪橇、trim 金边、suit 衣服、
//             sack 礼物袋、mitten 手套、gift1 gift2 袋口两个礼物
//   gifts     树下礼物，每个是 [盒身, 盒盖, 丝带]，可以写多个
//   pine      远处松树：[树色, 积雪色]
//   song      背景音乐，只能是 'silent' 平安夜、'jingle' 铃儿响叮当、'wish' 圣诞颂歌
// =====================================================================
window.THEMES = [
  {
    id: 'purple-blue',
    name: '紫蓝配色',
    acc: '#b9a6ff', acc2: '#7fd6ff', bg: '#05061a',
    sky: ['#04051a', '#1a1658', '#3b3aa0'],
    aur: ['#8a5cff', '#3fd8ff', 1.0],
    moon: '#dbe6ff',
    ground: ['#8f9bff', '#161a4a'],
    leaf: ['#7a5cff', '#4f7dff', '#a78bff', '#35c8ff', '#c9b8ff', '#5a48e0'],
    garland: ['#ffffff', '#9fe4ff', '#e0d4ff'],
    orn: ['#ff9df2', '#7df9ff', '#ffffff', '#b69cff', '#ffe29a'],
    star: '#fff3c4',
    fx: ['#b69cff', '#7df9ff', '#ffffff', '#ff9df2', '#6f8cff'],
    snow: '#dfe8ff',
    shape: 'snow', kind: 3, meteor: 6,
    rise: { kind: 0, rate: 3, size: 0.2 },
    deer: { body: '#ece8ff', dark: '#c3b8f0', light: '#ffffff', antler: '#a895f5', scarf: '#4f7dff', nose: '#ff6fd0', hoof: '#6a5cc0', glow: 'rgba(160,150,255,0.9)' },
    sleigh: { sleigh: '#4a36c8', trim: '#cfe6ff', suit: '#7a4dff', sack: '#2f6bff', mitten: '#cfe6ff', gift1: '#b69cff', gift2: '#35c8ff' },
    gifts: [['#6a4cff', '#8a70ff', '#cfe6ff'], ['#2f6bff', '#5a8cff', '#ffe29a'], ['#b69cff', '#d0c0ff', '#ffffff'], ['#35c8ff', '#7fdcff', '#7a4dff']],
    pine: ['#1c1f5e', '#aab6ff'],
    song: 'silent'
  },
  {
    id: 'pink-green',
    name: '粉绿配色',
    acc: '#ff9fcf', acc2: '#8cf5c4', bg: '#140b24',
    sky: ['#120a22', '#3d1b4a', '#8a3f78'],
    aur: ['#ff8fc7', '#7dffc9', 0.8],
    moon: '#ffdcee',
    ground: ['#ffb3d9', '#2a1436'],
    leaf: ['#2fe39a', '#3df0a8', '#1fc784', '#66f5bd', '#19b877', '#8cf5c4'],
    gain: 0.62,
    garland: ['#ff9fcf', '#ffd1e8', '#ffffff'],
    orn: ['#ff6fae', '#ffb3d4', '#ffffff', '#ffe08a', '#ff8fc7'],
    star: '#fff0d8',
    fx: ['#ff8fc7', '#8cf5c4', '#ffffff', '#ffd1e8', '#ffe08a'],
    snow: '#ffeaf4',
    shape: 'heart', kind: 4, meteor: 13,
    rise: { kind: 4, rate: 3.2, size: 0.38 },
    deer: { body: '#ffe9d6', dark: '#f3c9ae', light: '#ffffff', antler: '#e3a784', scarf: '#5fe6a8', nose: '#ff5fa2', hoof: '#c98a6e', glow: 'rgba(255,170,210,0.9)' },
    sleigh: { sleigh: '#3fcf98', trim: '#ffffff', suit: '#ff6fa8', sack: '#ffb3d4', mitten: '#8cf5c4', gift1: '#8cf5c4', gift2: '#ff8fc7' },
    gifts: [['#ff7fb6', '#ff9fcf', '#ffffff'], ['#49d49d', '#8cf5c4', '#ff8fc7'], ['#ffd1e8', '#ffe6f2', '#5fe6a8'], ['#ffffff', '#ffe6f2', '#ff6fae']],
    pine: ['#2b3a4a', '#ffd6ea'],
    song: 'jingle'
  },
  {
    id: 'red-green',
    name: '红绿配色',
    acc: '#ffd98a', acc2: '#ff6b78', bg: '#050a10',
    sky: ['#040910', '#0c2620', '#1c4a36'],
    aur: ['#2fe08a', '#ffd98a', 0.5],
    moon: '#ffeec2',
    ground: ['#ffe2b0', '#0e1f1a'],
    leaf: ['#1fbf62', '#2fe07a', '#0f9d4d', '#7dffb0', '#18a857', '#ffd98a'],
    gain: 0.85,
    garland: ['#ffd98a', '#fff1c4', '#ff6b78'],
    orn: ['#ff3b4e', '#ff5964', '#ffd700', '#ffffff', '#ff8a5c'],
    star: '#ffe27a',
    fx: ['#ff4d5e', '#2fe07a', '#ffd98a', '#ffffff', '#ff8a5c'],
    snow: '#fff6e4',
    shape: 'star', kind: 1, meteor: 13,
    rise: { kind: 1, rate: 3.5, size: 0.26 },
    deer: { body: '#c08552', dark: '#9a6238', light: '#f3d8b6', antler: '#7a4a2b', scarf: '#e03040', nose: '#ff2a3a', hoof: '#4a2f1d', glow: 'rgba(255,217,138,0.85)' },
    sleigh: { sleigh: '#1c8a4a', trim: '#ffd76a', suit: '#d81f33', sack: '#8a5a34', mitten: '#1c8a4a', gift1: '#ff4d5e', gift2: '#2fe07a' },
    gifts: [['#d81f33', '#f0384a', '#ffd76a'], ['#1c8a4a', '#27a85c', '#ff4d5e'], ['#ffd76a', '#ffe59a', '#d81f33'], ['#ffffff', '#f4f4f4', '#1c8a4a']],
    pine: ['#0f2e22', '#eaf6ee'],
    song: 'wish'
  }
];
