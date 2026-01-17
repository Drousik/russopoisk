const aiForm = document.getElementById("aiForm");
const aiInput = document.getElementById("aiInput");
const aiMessages = document.getElementById("aiMessages");

aiForm.onsubmit = async e => {
  e.preventDefault();
  const text = aiInput.value.trim();
  if(!text) return;

  addMsg(text,"user");
  aiInput.value="";
  addMsg("Думаю…","bot");

  const res = await fetch("http://localhost:3000/api/ai/chat",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({prompt:text})
  });
  const data = await res.json();
  aiMessages.lastChild.remove();
  addMsg(data.text || "Я пока учусь 🙂","bot");
};

function addMsg(text,type){
  const d=document.createElement("div");
  d.className="ai-msg "+type;
  d.textContent=text;
  aiMessages.appendChild(d);
  aiMessages.scrollTop=aiMessages.scrollHeight;
}
