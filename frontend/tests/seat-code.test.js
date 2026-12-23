import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import * as checkinFlow from '../src/composables/useCheckinFlow.js'
import * as seatCodePanelLogic from '../src/composables/useSeatCodePanel.js'
import { inflateSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { ref, computed } from 'vue'
import { BrowserQRCodeReader } from '@zxing/browser'
import zxingLibrary from '@zxing/library'
const { QRCodeWriter, BarcodeFormat, DecodeHintType } = zxingLibrary
const scannerContext=vm.createContext({})
const scannerModule=new vm.SourceTextModule(await readFile(new URL('../src/composables/seatScanner.js',import.meta.url),'utf8'),{context:scannerContext})
await scannerModule.link(specifier=>{
  if(specifier==='@zxing/browser')return new vm.SyntheticModule(['BrowserQRCodeReader'],function(){this.setExport('BrowserQRCodeReader',BrowserQRCodeReader)},{context:scannerContext})
  if(specifier==='@zxing/library')return new vm.SyntheticModule(['DecodeHintType'],function(){this.setExport('DecodeHintType',DecodeHintType)},{context:scannerContext})
  if(specifier==='qr-scanner')return new vm.SyntheticModule(['default'],function(){this.setExport('default',class {})},{context:scannerContext})
  return null
})
await scannerModule.evaluate()
const { createSeatScanner, scanFailure } = scannerModule.namespace
const code='studyroom-seat:v1:'+'a'.repeat(43)
const usage={id:12,checkin_at:'2026-10-30T08:00:00.125+08:00',ended_at:null,end_reason:null,settled_at:null,duration_seconds:0.125,observed_at:'2026-10-30T08:00:00.250+08:00',origin:'seat_code'}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return{resolve,promise}}
const tick=()=>new Promise(resolve=>setImmediate(resolve))
function scanner(options={}) {
  const decoded=[],errors=[],revoked=[],states=[]
  const urls={createObjectURL:()=> 'blob:test-image',revokeObjectURL:url=>revoked.push(url)}
  class Image { naturalWidth=320;naturalHeight=320;set src(value){queueMicrotask(()=>this.onload())} }
  const instance=createSeatScanner({onCode:async text=>{decoded.push(text)},onError:error=>errors.push(error),onCamera:active=>states.push(active),reader:{decodeFromImageUrl:async()=>({getText:()=>code})},urls,ImageClass:Image,...options})
  return {instance,decoded,errors,revoked,states}
}

test('installed BrowserQRCodeReader genuinely decodes QR pixels using actual ZXing implementation',()=>{
  const matrix=new QRCodeWriter().encode(code,BarcodeFormat.QR_CODE,320,320,new Map())
  const data=new Uint8ClampedArray(320*320*4)
  for(let y=0;y<320;y++) for(let x=0;x<320;x++) {const offset=(y*320+x)*4;data.fill(matrix.get(x,y)?0:255,offset,offset+3);data[offset+3]=255}
  const result=new BrowserQRCodeReader().decodeFromCanvas({width:320,height:320,getContext:()=>({getImageData:()=>({data})})})
  assert.equal(result.getText(),code)
})
test('uploaded image goes through decodeFromImageUrl and revokes its object URL after delivery',async()=>{
  const page=scanner()
  await page.instance.file({type:'image/png',size:100})
  assert.deepEqual(page.decoded,[code]);assert.deepEqual(page.revoked,['blob:test-image'])
})
test('invalid image type, size, dimensions and decoding errors stay visible, valid next file recovers',async()=>{
  let invalid=true
  const page=scanner({reader:{decodeFromImageUrl:async()=>{if(invalid)throw new Error('码图不完整');return{getText:()=>code}}}})
  await page.instance.file({type:'text/plain',size:1});assert.match(page.errors.at(-1),/PNG/)
  await page.instance.file({type:'image/jpeg',size:6*1024*1024});assert.match(page.errors.at(-1),/5MiB/)
  await page.instance.file({type:'image/png',size:100});assert.match(page.errors.at(-1),/码图不完整/)
  invalid=false;await page.instance.file({type:'image/png',size:100});assert.deepEqual(page.decoded,[code])
  class HugeImage {naturalWidth=4097;naturalHeight=1;set src(value){queueMicrotask(()=>this.onload())}}
  const huge=scanner({ImageClass:HugeImage});await huge.instance.file({type:'image/png',size:100});assert.match(huge.errors[0],/4096/)
})
test('leaving while camera permission is pending destroys late scanner and never delivers',async()=>{
  const pending=deferred();let destroyed=0,delivered=0
  class FakeQrScanner {
    constructor(video){this.video=video}
    start(){return pending.promise}
    destroy(){destroyed++;this.video.srcObject=null}
  }
  const page=scanner({QrScannerClass:FakeQrScanner,onCode:async()=>{delivered++}})
  const video={srcObject:null};const active=page.instance.camera(video);page.instance.stop()
  pending.resolve();await active
  assert.ok(destroyed>=1);assert.equal(delivered,0);assert.equal(video.srcObject,null)
})
test('camera duplicate callbacks submit once and destroy camera',async()=>{
  const hold=deferred();let callback,destroyed=0,submits=0
  class FakeQrScanner {
    constructor(video,resultCallback,options){assert.equal(options.preferredCamera,'environment');assert.equal(options.returnDetailedScanResult,true);const region=options.calculateScanRegion({videoWidth:1080,videoHeight:1920});assert.equal(region.x,0);assert.equal(region.y,0);assert.equal(region.width,1080);assert.equal(region.height,1920);assert.equal(region.downScaledWidth,800);assert.equal(region.downScaledHeight,1422);this.video=video;callback=resultCallback}
    async start(){}
    destroy(){destroyed++;this.video.srcObject=null}
  }
  const page=scanner({QrScannerClass:FakeQrScanner,onCode:async()=>{submits++;await hold.promise}})
  const video={srcObject:null};await page.instance.camera(video)
  callback({data:code});callback({data:code});await tick()
  assert.equal(submits,1);assert.equal(destroyed,1);assert.equal(video.srcObject,null)
  hold.resolve();await tick()
})
test('camera permission errors persist and explicit retry can start camera',async()=>{
  let denied=true,destroyed=0
  class FakeQrScanner {
    constructor(video){this.video=video}
    async start(){if(denied)throw{name:'NotAllowedError'}}
    destroy(){destroyed++;this.video.srcObject=null}
  }
  const page=scanner({QrScannerClass:FakeQrScanner})
  const video={srcObject:null}
  await page.instance.camera(video);assert.match(page.errors[0],/权限被拒绝/)
  denied=false;await page.instance.camera(video);page.instance.stop();assert.ok(destroyed>=1)
  assert.match(scanFailure({name:'NotFoundError'}),/未找到摄像头/)
  assert.match(scanFailure({name:'NotReadableError'}),/占用/)
})
async function moduleFrom(source,mocks,extra={}) {
  const context=vm.createContext(extra)
  const m=new vm.SourceTextModule(source,{context})
  await m.link(specifier=>{const values=mocks[specifier]||(specifier.endsWith('/useCheckinFlow.js')?checkinFlow:specifier.endsWith('/useSeatCodePanel.js')?seatCodePanelLogic:specifier.endsWith('.vue')?{default:{}}:null);assert.ok(values,specifier);return new vm.SyntheticModule(Object.keys(values),function(){for(const[key,value]of Object.entries(values))this.setExport(key,value)},{context})})
  await m.evaluate();return m.namespace
}
async function view(file,mocks,exports,extra={}) {const source=(await readFile(new URL(file,import.meta.url),'utf8')).split('<script setup>')[1].split('</script>')[0];return moduleFrom(source+`\nexport {${exports}}`,mocks,extra)}
async function checkin(overrides={}) {
  const calls=[],cleanup=[],props={id:'7'};let scan,routeChanged
  const page=await view('../src/views/CheckinView.vue',{
    vue:{ref,computed,onBeforeUnmount:handler=>cleanup.push(handler),watch:(source,handler)=>{routeChanged=handler;handler()}},
    '../api/reservation':{getReservation:async id=>{calls.push(['detail',id]);return{data:{id,allowed_actions:['checkin']}}},checkinReservation:async(id,text)=>{calls.push(['checkin',id,text])},...overrides},
    '../composables/seatScanner.js':{createSeatScanner:options=>{scan=options;return{stop(){calls.push(['stop'])},file:async()=>{},camera:async()=>{}}}},
    '../composables/checkinDeadline.js':{checkinDeadlineOf:()=>null}
  },'load,refresh,submitCode,reservation,success,scanError,scanNotice,detailError,submitting,canCheckin,needsResultCheck,checkinStatus', {defineProps:()=>props})
  await tick();return{...page,calls,scan,cleanup,changeId(id){props.id=id;routeChanged()}}
}
test('independent scan page loads own detail, submits original decoded code once and re-reads true state',async()=>{
  const pending=deferred();let submits=0
  const page=await checkin({getReservation:async id=>({data:{id,status:submits?'checked_in':'pending',allowed_actions:submits?[]:['checkin'],usage_record:submits?usage:null}}),checkinReservation:async(id,text)=>{assert.equal(id,'7');assert.equal(text,code);submits++;await pending.promise}})
  assert.equal(page.reservation.value.status,'pending')
  const first=page.submitCode(code);await page.submitCode(code);assert.equal(submits,1)
  pending.resolve();await first;assert.equal(page.success.value,true);assert.equal(page.reservation.value.usage_record.checkin_at,usage.checkin_at)
  page.cleanup[0]();assert.equal(page.calls.at(-1)[0],'stop')
})
test('deadline conflict refreshes true no_show and network uncertainty requires deliberate retry',async()=>{
  let details=0
  const page=await checkin({getReservation:async()=>({data:{allowed_actions:++details===1?['checkin']:[],status:details===1?'pending':'unused_ended'}}),checkinReservation:async()=>{throw{status:409,details:{termination_reason:'no_show'}}}})
  await page.submitCode(code);assert.match(page.scanError.value,/已超过签到期限/);assert.equal(page.canCheckin.value,false)
  const network=await checkin({checkinReservation:async()=>{throw{status:null}}});await network.submitCode(code);assert.match(network.scanError.value,/结果尚未确认/);assert.equal(network.success.value,false);assert.equal(network.submitting.value,false)
})
test('API adapters use explicit code body, own reservation detail and Bearer blob request configuration',async()=>{
  const calls=[];const request={get:(...args)=>calls.push(['get',...args]),post:(...args)=>calls.push(['post',...args]),patch:(...args)=>calls.push(['patch',...args])}
  const api=await moduleFrom(await readFile(new URL('../src/api/reservation.js',import.meta.url),'utf8'),{'./request':{default:request}})
  api.getReservation(7);api.checkinReservation(7,code)
  assert.equal(calls[0][1],'/reservations/7');assert.equal(calls[1][2].seat_code,code)
  const admin=await moduleFrom(await readFile(new URL('../src/api/admin.js',import.meta.url),'utf8'),{'./request':{default:request}})
  admin.getSeatCodePng(3,2);assert.equal(calls.at(-1)[2].responseType,'blob');assert.equal(calls.at(-1)[2].params.expected_version,2)
  admin.rotateSeatCode(3,{version:2,reason:'更换打印件'});assert.equal(calls.at(-1)[1],'/admin/seats/3/code/rotate')
})
test('mine navigates to scan route instead of old bodyless checkin; printing uses safe DOM and loaded image',async()=>{
  const mine=(await Promise.all(['../src/views/MyReservationsView.vue','../src/composables/useMyReservationsActions.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join(' ')
  assert.match(mine,/router.push\(\{ name: 'checkin'/);assert.doesNotMatch(mine,/checkinReservation/)
  const routes=await readFile(new URL('../src/router/index.js',import.meta.url),'utf8');assert.match(routes,/path: '\/mine\/:id\/checkin'/)
  const admin=await readFile(new URL('../src/components/admin/SeatCodePanel.vue',import.meta.url),'utf8')
  assert.doesNotMatch(admin,/document.write|innerHTML/);assert.match(admin,/image.onload = .*popup.print/);assert.match(admin,/if \(!imageReady.value/)
})

test('configured seat code panel imports the campus timestamp formatter used by its template',async()=>{
  const panel=await readFile(new URL('../src/components/admin/SeatCodePanel.vue',import.meta.url),'utf8')
  assert.match(panel,/import \{ formatCampusDateTime \} from '\.\.\/\.\.\/composables\/campusDateTime\.js'/)
  assert.match(panel,/formatCampusDateTime\(metadata\.created_at\)/)
})

test('seat code panel uses code version for writes, preserves reasons on conflict, and revokes replaced PNG URLs',async()=>{
  const calls=[],revoked=[];let version=0,configured=false,fail=false,pngFailure=false
  const api={
    getSeatCode:async()=>({data:{seat_id:3,configured,enabled:true,version}}),
    getSeatCodePng:async(id,expectedVersion)=>{assert.equal(expectedVersion,version);if(pngFailure)throw{status:409,message:'码版本已变更'};return{type:'image/png'}},
    createSeatCode:async(id,body)=>{calls.push(['create',id,body]);configured=true;version=1},
    rotateSeatCode:async(id,body)=>{calls.push(['rotate',id,body]);if(fail)throw{status:409,message:'码已轮换'};version++},
    updateSeatCode:async(id,body)=>{calls.push(['toggle',id,body]);version++}
  }
  let cleanup
  const page=await view('../src/components/admin/SeatCodePanel.vue',{
    vue:{ref,onMounted(){},onBeforeUnmount:handler=>{cleanup=handler}},'../../api/admin':api,
    './userForm.js':{operationReason:text=>{if(!text.trim())throw new Error('请填写操作理由');return text.trim()}},
    '../../composables/campusDateTime.js':{formatCampusDateTime:value=>String(value)}
  },'load,mutate,reason,metadata,imageUrl,imageReady,pngError,printCode,error,formError,saving',{defineProps:()=>({seat:{id:3,version:99,seat_no:'A1'},roomName:'测试空间'}),defineEmits:()=>()=>{},URL:{createObjectURL:()=> 'blob:png',revokeObjectURL:url=>revoked.push(url)}})
  await page.load();assert.equal(page.metadata.value.configured,false)
  await page.mutate('create');assert.match(page.formError.value,/理由/);assert.equal(calls.length,0)
  page.reason.value=' 初次打印 ';await page.mutate('create');assert.equal(calls[0][2].version,0);assert.equal(page.metadata.value.version,1)
  page.reason.value='旧件丢失';fail=true;await page.mutate('rotate');assert.equal(calls[1][2].version,1);assert.equal(page.reason.value,'旧件丢失');assert.match(page.error.value,/刷新当前码状态/)
  fail=false;await page.load();await page.mutate('rotate');assert.equal(page.metadata.value.version,2);assert.ok(revoked.length>0)
  page.imageReady.value=true;pngFailure=true;await page.load();assert.equal(page.imageUrl.value,'');assert.equal(page.imageReady.value,false);assert.match(page.pngError.value,/版本不一致/);page.printCode()
  cleanup();assert.equal(page.imageUrl.value,'')
})

test('a prior reservation submission cannot mark another route as successful or reload after unmount',async()=>{
  const pending=deferred()
  const page=await checkin({checkinReservation:async()=>pending.promise})
  const attempt=page.submitCode(code);page.changeId('8');await tick();pending.resolve();await attempt
  assert.equal(page.success.value,false);assert.equal(page.calls.filter(call=>call[0]==='detail').length,2)
  const leavePending=deferred();const leaving=await checkin({checkinReservation:async()=>leavePending.promise})
  const leavingAttempt=leaving.submitCode(code);leaving.cleanup[0]();leavePending.resolve();await leavingAttempt
  assert.equal(leaving.success.value,false);assert.equal(leaving.calls.filter(call=>call[0]==='detail').length,1)
})
test('network result uncertainty is resolved only by true checked-in detail, including a later explicit retry',async()=>{
  let reads=0
  const page=await checkin({getReservation:async()=>{reads++;if(reads===2)throw new Error('查询断网');return{data:{status:reads===1?'pending':'checked_in',usage_record:reads===1?null:usage,allowed_actions:reads===1?['checkin']:[]}}},checkinReservation:async()=>{throw{status:null}}})
  await page.submitCode(code);assert.match(page.scanError.value,/结果尚未确认/);assert.match(page.detailError.value,/查询断网/);assert.equal(page.success.value,false)
  await page.refresh()
  assert.equal(page.scanError.value,'')
  assert.equal(page.needsResultCheck.value,false)
  assert.equal(page.checkinStatus.value,'已签到，可以开始自习')
  assert.equal(page.canCheckin.value,false)
  assert.equal(page.success.value,false)
})

test('checking a lost sign-in result reads the reservation again without submitting another scan', async () => {
  let reads = 0, submits = 0
  const page = await checkin({
    getReservation: async () => {
      if (++reads === 2) throw new Error('查询断网')
      return { data: { status: 'pending', allowed_actions: ['checkin'] } }
    },
    checkinReservation: async () => {
      submits++
      throw { status: 504 }
    },
  })

  await page.submitCode(code)
  assert.equal(page.needsResultCheck.value, true)
  assert.equal(page.canCheckin.value, false)
  await page.submitCode(code)
  await page.refresh()
  assert.equal(submits, 1)
  assert.equal(page.canCheckin.value, true)
  assert.equal(page.needsResultCheck.value, false)
})

test('successful checkin HTTP response alone cannot claim usage until true detail record is available',async()=>{
  let reads=0
  const page=await checkin({getReservation:async()=>{reads++;if(reads===2)throw new Error('详情查询失败');return{data:{status:reads===1?'pending':'checked_in',usage_record:reads>=4?usage:null,allowed_actions:reads===1?['checkin']:[]}}}})
  await page.submitCode(code);assert.equal(page.success.value,false);assert.equal(page.needsResultCheck.value,true)
  await page.load();assert.equal(page.success.value,false);assert.equal(page.needsResultCheck.value,true)
  await page.load();assert.equal(page.success.value,true);assert.equal(page.reservation.value.usage_record.origin,'seat_code')
})
test('network unknown is not resolved from legacy top-level checkin timestamp without a usage record',async()=>{
  let reads=0
  const page=await checkin({getReservation:async()=>({data:{status:++reads===1?'pending':'checked_in',checkin_at:'2026-10-30T08:00:00',checkout_at:null,usage_record:null,allowed_actions:reads===1?['checkin']:[]}}),checkinReservation:async()=>{throw{status:null}}})
  await page.submitCode(code);assert.equal(page.success.value,false);assert.match(page.scanError.value,/结果尚未确认/)
})

test('checkin detail can display subsequent management cancellation without hiding true usage or private coordination',async()=>{
  let reads=0
  const page=await checkin({getReservation:async()=>({data:{status:++reads===1?'pending':'cancelled',allowed_actions:reads===1?['checkin']:[],termination_reason:reads===1?null:'admin_resource_change',termination_note:'工程模拟：当次公开检修原因',usage_record:reads===1?null:{...usage,ended_at:'2026-10-30T08:01:00.125+08:00',end_reason:'admin_resource_change',duration_seconds:60}}})})
  await page.submitCode(code);assert.equal(page.success.value,false);assert.equal(page.checkinStatus.value,'预约已取消');assert.equal(page.reservation.value.usage_record.duration_seconds,60);assert.equal(page.reservation.value.termination_note,'工程模拟：当次公开检修原因')
})

test('fixed clean generated PNG regressions fail generic detection but production file fallback decodes the actual original pixels exactly',async()=>{
  const fixtures=JSON.parse(await readFile(new URL('./fixtures/qr-detector-regressions.json',import.meta.url),'utf8')),digest=value=>createHash('sha256').update(value).digest('hex')
  for(const fixture of fixtures){
    const png=await readFile(new URL(`./fixtures/${fixture.png}`,import.meta.url)),pixels=inflateSync(await readFile(new URL(`./fixtures/${fixture.rgba}`,import.meta.url)))
    assert.equal(digest(png),fixture.png_sha256);assert.equal(digest(pixels),fixture.rgba_sha256);assert.equal(pixels.length,fixture.width*fixture.height*4)
    const canvas={width:fixture.width,height:fixture.height,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(pixels)})})},generic=new BrowserQRCodeReader(),pure=new BrowserQRCodeReader(new Map([[DecodeHintType.PURE_BARCODE,true]]))
    assert.throws(()=>generic.decodeFromCanvas(canvas));let primaryCalls=0,pureCalls=0;const decodedHashes=[]
    const page=scanner({reader:{decodeFromImageUrl:async url=>{assert.equal(url,'blob:test-image');primaryCalls++;return generic.decodeFromCanvas(canvas)}},pureReader:{decodeFromImageUrl:async url=>{assert.equal(url,'blob:test-image');pureCalls++;return pure.decodeFromCanvas(canvas)}},onCode:async text=>decodedHashes.push(digest(text))})
    await page.instance.file({type:'image/png',size:png.length});assert.equal(primaryCalls,1);assert.equal(pureCalls,1);assert.equal(decodedHashes.length,1);assert.equal(decodedHashes[0],fixture.decoded_sha256);assert.equal(page.errors.length,0);assert.deepEqual(page.revoked,['blob:test-image'])
  }
})
test('file fallback is unused after default success, preserves failures and rejects non-seat content without submitting it',async()=>{
  let pureCalls=0;const normal=scanner({pureReader:{decodeFromImageUrl:async()=>{pureCalls++;throw new Error('不得执行')}}});await normal.instance.file({type:'image/png',size:100});assert.equal(pureCalls,0);assert.equal(normal.decoded.length,1)
  const broken=scanner({reader:{decodeFromImageUrl:async()=>{throw new Error('原图未识别')}},pureReader:{decodeFromImageUrl:async()=>{throw new Error('纯图也未识别')}}});await broken.instance.file({type:'image/png',size:100});assert.match(broken.errors[0],/原图未识别/);assert.equal(broken.decoded.length,0);assert.deepEqual(broken.revoked,['blob:test-image'])
  for(const reader of [{decodeFromImageUrl:async()=>({getText:()=> 'not-a-seat-code'})},{decodeFromImageUrl:async()=>{throw new Error('默认未识别')}}]){const page=scanner({reader,pureReader:{decodeFromImageUrl:async()=>({getText:()=> 'studyroom-seat:v1:invalid'})}});await page.instance.file({type:'image/png',size:100});assert.match(page.errors[0],/座位码格式错误/);assert.equal(page.decoded.length,0);assert.deepEqual(page.revoked,['blob:test-image'])}
})
test('leaving during default or pure file decode prevents fallback delivery and revokes only the owned image URL',async()=>{
  const primary=deferred();let pureCalls=0;const before=scanner({reader:{decodeFromImageUrl:()=>primary.promise},pureReader:{decodeFromImageUrl:async()=>{pureCalls++;return{getText:()=>code}}}});const first=before.instance.file({type:'image/png',size:100});await tick();before.instance.stop();primary.resolve(Promise.reject(new Error('旧读取失败')));await first;assert.equal(pureCalls,0);assert.equal(before.decoded.length,0);assert.equal(before.errors.length,0);assert.deepEqual(before.revoked,['blob:test-image'])
  const fallback=deferred(),during=scanner({reader:{decodeFromImageUrl:async()=>{throw new Error('默认未识别')}},pureReader:{decodeFromImageUrl:()=>fallback.promise}});const second=during.instance.file({type:'image/png',size:100});await tick();during.instance.stop();fallback.resolve({getText:()=>code});await second;assert.equal(during.decoded.length,0);assert.equal(during.errors.length,0);assert.deepEqual(during.revoked,['blob:test-image'])
})
