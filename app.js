const $ = (id) => document.getElementById(id);
const state = { apiKey: "", model: "gpt-4.1-mini", chats: [], activeId: null, busy: false };
const messagesEl = $("messages"), welcome = $("welcome"), promptEl = $("prompt");

function newId(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function escapeHTML(s){ return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function activeChat(){ return state.chats.find(c=>c.id===state.activeId); }
function setWelcome(){ welcome.hidden = !!(activeChat()?.messages.length); }
function renderHistory(){
  const host=$("history");
  if(!state.chats.length){host.innerHTML='<div class="empty-history">هنوز گفتگویی نداری</div>';return;}
  host.innerHTML="";
  [...state.chats].reverse().forEach(chat=>{
    const b=document.createElement("button"); b.className="history-item"; b.textContent=chat.title;
    b.onclick=()=>{state.activeId=chat.id;renderMessages();$("sidebar").classList.remove("open");}; host.appendChild(b);
  });
}
function renderMessages(){
  messagesEl.innerHTML="";
  const chat=activeChat();
  if(chat) chat.messages.forEach(m=>addMessage(m.role,m.content,false));
  setWelcome(); renderHistory();
}
function addMessage(role,content,scroll=true){
  const wrap=document.createElement("div"); wrap.className="message "+(role==="user"?"user":"assistant");
  const avatar=document.createElement("div"); avatar.className="message-avatar"; avatar.textContent=role==="user"?"ش":"✦";
  const bubble=document.createElement("div"); bubble.className="bubble"; bubble.textContent=content;
  wrap.append(avatar,bubble); messagesEl.appendChild(wrap);
  if(scroll) wrap.scrollIntoView({behavior:"smooth",block:"end"});
  return bubble;
}
function startNewChat(){
  const chat={id:newId(),title:"گفتگوی جدید",messages:[]}; state.chats.push(chat);state.activeId=chat.id;
  renderMessages();promptEl.focus();
}
function openSettings(){ $("settingsModal").hidden=false; $("apiKey").value=state.apiKey; $("model").value=state.model; }
function saveSettings(){
  state.apiKey=$("apiKey").value.trim();state.model=$("model").value;
  $("modelName").textContent="OpenAI · "+state.model;
  $("settingsModal").hidden=true;
}
async function sendMessage(text){
  text=text.trim(); if(!text||state.busy)return;
  if(!state.apiKey){openSettings();return;}
  if(!activeChat())startNewChat();
  const chat=activeChat();
  chat.messages.push({role:"user",content:text});
  if(chat.messages.length===1)chat.title=text.slice(0,34)+(text.length>34?"…":"");
  addMessage("user",text);setWelcome();renderHistory();promptEl.value="";resizeInput();
  state.busy=true;$("send").disabled=true;
  const typing=addMessage("assistant","در حال فکر کردن...",true);typing.classList.add("typing");
  try{
    const response=await fetch("https://api.openai.com/v1/responses",{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+state.apiKey},
      body:JSON.stringify({model:state.model,input:chat.messages.map(m=>({role:m.role,content:[{type:"input_text",text:m.content}]}))})
    });
    const data=await response.json();
    if(!response.ok) throw new Error(data.error?.message||"خطا در ارتباط با OpenAI");
    let answer=data.output?.flatMap(item=>item.content||[]).filter(c=>c.type==="output_text").map(c=>c.text).join("\n").trim();
    if(!answer) answer="پاسخی دریافت نشد. لطفاً دوباره تلاش کن.";
    typing.classList.remove("typing");typing.textContent=answer;
    chat.messages.push({role:"assistant",content:answer});
  }catch(err){
    typing.classList.remove("typing");typing.textContent="خطا: "+err.message+"\n\nکلید API، اعتبار حساب و دسترسی شبکه را بررسی کن.";
  }finally{state.busy=false;$("send").disabled=false;promptEl.focus();}
}
function resizeInput(){promptEl.style.height="auto";promptEl.style.height=Math.min(promptEl.scrollHeight,160)+"px";}
$("newChat").onclick=startNewChat;
$("settingsOpen").onclick=openSettings;$("settingsTop").onclick=openSettings;
$("settingsClose").onclick=()=>$("settingsModal").hidden=true;
$("saveSettings").onclick=saveSettings;
$("toggleKey").onclick=()=>{const input=$("apiKey");input.type=input.type==="password"?"text":"password";$("toggleKey").textContent=input.type==="password"?"نمایش":"مخفی"};
$("send").onclick=()=>sendMessage(promptEl.value);
promptEl.addEventListener("input",resizeInput);
promptEl.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage(promptEl.value)}});
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>{promptEl.value=b.dataset.prompt;sendMessage(promptEl.value)});
$("mobileMenu").onclick=()=>$("sidebar").classList.toggle("open");
$("settingsModal").addEventListener("click",e=>{if(e.target===$("settingsModal"))$("settingsModal").hidden=true});
renderHistory();setWelcome();
