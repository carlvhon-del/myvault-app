const DB_KEY = "myvault.encrypted.v1";
const SALT_KEY = "myvault.salt.v1";
const ITERATIONS = 310000;
let key = null, vault = null, activeTab = "passwords", taskFilter = "all", editRef = null;
const $ = id => document.getElementById(id);
const freshVault = () => ({passwords:[],notes:[],tasks:[],trips:[]});
const uid = () => crypto.randomUUID();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200)}
function bytes(length){return crypto.getRandomValues(new Uint8Array(length))}
async function derive(pass,salt){const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function encryptVault(){const iv=bytes(12), plain=new TextEncoder().encode(JSON.stringify(vault));const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,plain);localStorage.setItem(DB_KEY,JSON.stringify({iv:b64(iv),cipher:b64(cipher)}))}
async function decryptVault(){const box=JSON.parse(localStorage.getItem(DB_KEY));const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(box.iv)},key,unb64(box.cipher));vault=JSON.parse(new TextDecoder().decode(plain))}
function hasVault(){return !!localStorage.getItem(DB_KEY)}
function gateSetup(){ $("gate-copy").textContent="Create a master password to encrypt your private vault."; $("gate-submit").textContent="Create MyVault"; $("confirm-wrap").classList.remove("hidden"); $("master").autocomplete="new-password"; $("gate-hint").textContent="Choose a strong password you can remember. It is not stored anywhere. If you forget it, your data cannot be recovered."; }

// Encrypted backup export/import. The file contains the existing AES-GCM
// ciphertext and PBKDF2 salt; no plaintext vault records or master password.
$("backup-button").addEventListener("click",()=>{$("backup-error").textContent="";$("backup-dialog").showModal()});
$("close-backup").addEventListener("click",()=>$("backup-dialog").close());
$("export-backup").addEventListener("click",async()=>{
  try{
    if(!key || !vault) throw Error("Unlock your vault before creating a backup.");
    const payload={
      format:"MYVAULT_ENCRYPTED_BACKUP",
      version:1,
      createdAt:new Date().toISOString(),
      kdf:{name:"PBKDF2",hash:"SHA-256",iterations:ITERATIONS},
      encryption:{name:"AES-GCM",keyLength:256},
      salt:localStorage.getItem(SALT_KEY),
      vault:JSON.parse(localStorage.getItem(DB_KEY))
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const file=new File([blob],"MyVault-Encrypted-Backup-"+new Date().toISOString().slice(0,10)+".myvault",{type:"application/json"});
    if(navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:"MyVault encrypted backup",text:"Encrypted MyVault backup. Keep it private."});
      toast("Choose Save to Files, then iCloud Drive if desired.");
    }else{
      const url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1500);
      toast("Backup downloaded. Move it to iCloud Drive in Files.");
    }
    $("backup-error").textContent="";
  }catch(err){$("backup-error").textContent=err.message||"Backup could not be created."}
});
$("restore-file").addEventListener("change",async e=>{
  const file=e.target.files?.[0]; if(!file)return;
  try{
    const payload=JSON.parse(await file.text());
    if(payload.format!=="MYVAULT_ENCRYPTED_BACKUP" || payload.version!==1 || !payload.salt || !payload.vault?.iv || !payload.vault?.cipher) throw Error("This doesn't look like a valid MyVault backup.");
    const pass=prompt("Enter the master password used when this backup was created. The current vault will be replaced.");
    if(pass===null){e.target.value="";return}
    const candidateKey=await derive(pass,unb64(payload.salt));
    const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(payload.vault.iv)},candidateKey,unb64(payload.vault.cipher));
    const candidateVault=JSON.parse(new TextDecoder().decode(plain));
    if(!candidateVault || !Array.isArray(candidateVault.passwords) || !Array.isArray(candidateVault.notes) || !Array.isArray(candidateVault.tasks) || !Array.isArray(candidateVault.trips)) throw Error("Backup contents are invalid.");
    if(!confirm("Restore this backup and replace the data currently on this device? This cannot be undone.")){e.target.value="";return}
    localStorage.setItem(SALT_KEY,payload.salt);
    localStorage.setItem(DB_KEY,JSON.stringify(payload.vault));
    key=candidateKey;vault=candidateVault;
    $("backup-dialog").close();render();toast("Backup restored successfully.");
  }catch(err){$("backup-error").textContent="Restore failed. Check the file and master password."; }
  finally{e.target.value=""}
});

$("gate-form").addEventListener("submit",async e=>{e.preventDefault();$("gate-error").textContent="";const pass=$("master").value;
 try{
  if(!hasVault()){
   if(pass.length<10) throw Error("Use at least 10 characters for your master password.");
   if(pass!==$("confirm").value) throw Error("The passwords do not match.");
   const salt=bytes(16);localStorage.setItem(SALT_KEY,b64(salt));key=await derive(pass,salt);vault=freshVault();await encryptVault();
  }else{key=await derive(pass,unb64(localStorage.getItem(SALT_KEY)));await decryptVault();}
  $("master").value="";$("confirm").value="";$("gate").classList.add("hidden");$("workspace").classList.remove("hidden");render();
 }catch(err){key=null;vault=null;$("gate-error").textContent=hasVault()?"Could not unlock. Check your master password.":err.message}
});
if(!hasVault())gateSetup();else $("gate-submit").textContent="Unlock MyVault";
async function persist(){await encryptVault()}
function showTab(tab){activeTab=tab;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));["passwords","notes","todo","travel"].forEach(t=>$(t+"-panel").classList.toggle("hidden",t!==tab));$("page-title").textContent=({passwords:"Passwords",notes:"Notes",todo:"To Do",travel:"Travel"})[tab];$("add-button").setAttribute("aria-label","Add "+tab);render()}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.tab)));
$("add-button").addEventListener("click",()=>openEditor());
$("task-filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;taskFilter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderTasks()});
$("password-search").addEventListener("input",renderPasswords);$("note-search").addEventListener("input",renderNotes);
function render(){renderPasswords();renderNotes();renderTasks();renderTrips()}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderPasswords(){
 const q=$("password-search").value.toLowerCase();
 const arr=vault.passwords.filter(x=>(x.title+" "+x.username+" "+x.website).toLowerCase().includes(q));
 $("password-list").innerHTML=arr.map(x=>`<article class="entry password-entry"><div class="account-logo">${x.logo?`<img src="${x.logo}" alt="">`:`<span>${esc((x.title||"?").trim().charAt(0).toUpperCase())}</span>`}</div><div class="entry-main"><div class="entry-title">${esc(x.title)}</div><div class="entry-sub">${esc(x.username)}${x.website?" · "+esc(x.website):""}</div></div><div class="entry-actions password-actions"><button class="small-action" data-reveal="${x.id}">Show</button><button class="small-action" data-copy="${x.id}">Copy</button><button class="small-action" data-edit-password="${x.id}">Edit</button><button class="small-action danger-action" data-delete-password="${x.id}">Delete</button></div></article>`).join("");
 $("password-empty").classList.toggle("hidden",arr.length>0)
}
$("password-list").addEventListener("click",async e=>{
 const reveal=e.target.dataset.reveal,copy=e.target.dataset.copy,edit=e.target.dataset.editPassword,del=e.target.dataset.deletePassword;
 if(reveal){const item=vault.passwords.find(x=>x.id===reveal);if(item)alert("Password for "+item.title+":\\n"+item.password)}
 if(copy){const item=vault.passwords.find(x=>x.id===copy);if(item){await navigator.clipboard.writeText(item.password);toast("Password copied. Clear your clipboard when finished.")}}
 if(edit)openEditor("passwords",edit);
 if(del){const item=vault.passwords.find(x=>x.id===del);if(item&&confirm("Delete the saved password for "+item.title+"? This cannot be undone.")){vault.passwords=vault.passwords.filter(x=>x.id!==del);await persist();renderPasswords();toast("Password deleted.")}}
});
function renderNotes(){const q=$("note-search").value.toLowerCase();const arr=vault.notes.filter(x=>(x.title+" "+x.body).toLowerCase().includes(q));$("note-list").innerHTML=arr.map(x=>`<article class="entry"><div class="entry-main"><div class="entry-title">${esc(x.title)}</div><div class="entry-sub">${esc(x.body.slice(0,100))}</div></div><div class="entry-actions"><button class="small-action" data-edit-note="${x.id}">Edit</button><button class="small-action" data-del-note="${x.id}">×</button></div></article>`).join("");$("note-empty").classList.toggle("hidden",arr.length>0)}
$("note-list").addEventListener("click",e=>{if(e.target.dataset.editNote)openEditor("notes",e.target.dataset.editNote);if(e.target.dataset.delNote){vault.notes=vault.notes.filter(x=>x.id!==e.target.dataset.delNote);persist().then(render)}});
function renderTasks(){const arr=vault.tasks.filter(x=>taskFilter==="all"||(taskFilter==="open"&&!x.done)||(taskFilter==="done"&&x.done));$("task-list").innerHTML=arr.map(x=>`<article class="entry ${x.done?"done":""}"><input class="task-check" type="checkbox" ${x.done?"checked":""} data-task="${x.id}" aria-label="Complete task"><div class="entry-main"><div class="entry-title">${esc(x.title)}</div></div><button class="small-action" data-del-task="${x.id}">×</button></article>`).join("");$("task-empty").classList.toggle("hidden",arr.length>0)}
$("task-list").addEventListener("change",e=>{const id=e.target.dataset.task;if(!id)return;const t=vault.tasks.find(x=>x.id===id);t.done=e.target.checked;persist().then(renderTasks)});
$("task-list").addEventListener("click",e=>{const id=e.target.dataset.delTask;if(id){vault.tasks=vault.tasks.filter(x=>x.id!==id);persist().then(renderTasks)}});
function renderTrips(){$("trip-count").textContent=vault.trips.length+" saved";$("trip-list").innerHTML=vault.trips.map(x=>`<article class="entry"><div class="entry-main"><div class="entry-title">✈ ${esc(x.destination)}</div><div class="entry-sub">${esc(x.dates)}${x.notes?" · "+esc(x.notes):""}</div></div><button class="small-action" data-del-trip="${x.id}">×</button></article>`).join("");$("trip-empty").classList.toggle("hidden",vault.trips.length>0)}
$("trip-list").addEventListener("click",e=>{const id=e.target.dataset.delTrip;if(id){vault.trips=vault.trips.filter(x=>x.id!==id);persist().then(renderTrips)}});
function field(label,name,placeholder="",type="text",value=""){return `<div class="field"><label for="f-${name}">${label}</label>${type==="textarea"?`<textarea id="f-${name}" name="${name}" placeholder="${placeholder}">${esc(value)}</textarea>`:`<input id="f-${name}" name="${name}" type="${type}" placeholder="${placeholder}" value="${esc(value)}" ${type==="password"?"autocomplete=\"new-password\"":""}>`}</div>`}
function openEditor(kind=activeTab,id=null){
 editRef=id;
 const item=id?(kind==="notes"?vault.notes:kind==="passwords"?vault.passwords:kind==="todo"?vault.tasks:vault.trips).find(x=>x.id===id):null;
 let html="",title="";
 if(kind==="passwords"){
  title=item?"Edit password":"New password";
  html=field("Account name","title","e.g. Email","text",item?.title)+field("Username or email","username","name@example.com","text",item?.username)+field("Website (optional)","website","https://example.com","url",item?.website)+field("Password","password","Enter password","password",item?.password)+`<div class="field"><label for="f-logo">Account logo (optional)</label><input id="f-logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"><small class="field-hint">${item?.logo?"Choose a new image to replace the current logo. Leave empty to keep it.":"Upload a small logo image for this account."}</small></div>`;
 }
 if(kind==="notes"){title=item?"Edit note":"New note";html=field("Title","title","Note title","text",item?.title)+field("Note","body","Write something...","textarea",item?.body)}
 if(kind==="todo"){title="New task";html=field("Task","title","What needs doing?")}
 if(kind==="travel"){title="New trip";html=field("Destination","destination","Where are you going?")+field("Dates","dates","e.g. 12–18 June")+field("Travel notes","notes","Booking details, reminders...","textarea")}
 $("editor-title").textContent=title;$("editor-fields").innerHTML=html;$("editor").showModal()
}
$("cancel-editor").addEventListener("click",()=>$("editor").close());
$("editor-form").addEventListener("submit",async e=>{
 e.preventDefault();const f=new FormData(e.target),v=n=>String(f.get(n)||"").trim();
 if(activeTab==="passwords"){
  if(!v("title")||!v("password"))return toast("Account name and password are required.");
  const existing=editRef?vault.passwords.find(x=>x.id===editRef):null;let logo=existing?.logo||"";
  const file=f.get("logo");
  if(file instanceof File&&file.size){
   if(!file.type.startsWith("image/"))return toast("Please choose an image file.");
   if(file.size>500*1024)return toast("Please use a logo smaller than 500 KB.");
   logo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Logo could not be read."));reader.readAsDataURL(file)});
  }
  const record={id:existing?.id||uid(),title:v("title"),username:v("username"),website:v("website"),password:v("password"),logo};
  if(existing)Object.assign(existing,record);else vault.passwords.unshift(record);
 }
 if(activeTab==="notes"){if(!v("title"))return toast("Please add a title.");if(editRef){const n=vault.notes.find(x=>x.id===editRef);n.title=v("title");n.body=v("body")}else vault.notes.unshift({id:uid(),title:v("title"),body:v("body")})}
 if(activeTab==="todo"){if(!v("title"))return toast("Please enter a task.");vault.tasks.unshift({id:uid(),title:v("title"),done:false})}
 if(activeTab==="travel"){if(!v("destination"))return toast("Please enter a destination.");vault.trips.unshift({id:uid(),destination:v("destination"),dates:v("dates"),notes:v("notes")})}
 await persist();$("editor").close();render();toast("Saved securely on this device.")
});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&key){key=null;vault=null;$("workspace").classList.add("hidden");$("gate").classList.remove("hidden");$("gate-copy").textContent="Vault locked. Enter your master password to continue."; $("gate-submit").textContent="Unlock MyVault";$("confirm-wrap").classList.add("hidden")}});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
