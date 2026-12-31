(() => {
"use strict";
const byId = id => document.getElementById(id);
const sheetDefaults = () => Array.from({length:12}, () => Array(8).fill(""));
if (!Array.isArray(data.sheets) || !data.sheets.length) {
  data.sheets = [{id:"sheet-" + Date.now(), name:"Sheet1", cells:Array.isArray(data.sheet)?data.sheet:sheetDefaults(), styles:{}}];
}
data.sheets = data.sheets.map((s,i) => ({
  id:String(s.id || ("sheet-"+i)), name:String(s.name || ("Sheet"+(i+1))),
  cells:Array.isArray(s.cells)?s.cells:sheetDefaults(), styles:s.styles && typeof s.styles==="object"?s.styles:{},
  merges:Array.isArray(s.merges)?s.merges.filter(value=>typeof value==="string"&&/^[A-Z]{1,3}[1-9]\\d*:[A-Z]{1,3}[1-9]\\d*$/i.test(value)):[]
}));
let activeSheetId = data.activeSheetId && data.sheets.some(s=>s.id===data.activeSheetId) ? data.activeSheetId : data.sheets[0].id;
let selectedCell = {r:0,c:0}, sortDescending = false;
const activeSheet = () => data.sheets.find(s=>s.id===activeSheetId) || data.sheets[0];
const syncSheet = () => {
  const s=activeSheet(); data.sheet=s.cells;
  rows=Math.max(1,s.cells.length); cols=Math.max(1,...s.cells.map(r=>r.length));
  s.cells.forEach(r=>{while(r.length<cols)r.push("");});
  data.activeSheetId=activeSheetId;
};
syncSheet();
const colLetters = n => {let out="";for(n++;n;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;};
const mergeBounds = range => {
  const match=/^([A-Z]{1,3}[1-9]\\d*):([A-Z]{1,3}[1-9]\\d*)$/i.exec(String(range||""));
  if(!match)return null;
  try{const a=parseRef(match[1]),b=parseRef(match[2]);if(a.r>b.r||a.c>b.c||(a.r===b.r&&a.c===b.c))return null;return {r:a.r,c:a.c,rowSpan:b.r-a.r+1,colSpan:b.c-a.c+1};}catch{return null;}
};
const parseRef = ref => {const m=/^([A-Z]+)([1-9]\d*)$/i.exec(ref);if(!m)throw Error("#REF!");let c=0;for(const ch of m[1].toUpperCase())c=c*26+ch.charCodeAt(0)-64;const r=Number(m[2])-1;if(!Number.isSafeInteger(r)||r<0||r>=1048576||c<1||c>16384)throw Error("#REF!");return {r,c:c-1};};
const rawAt = (r,c,sheet=activeSheet()) => String(sheet.cells[r]?.[c] ?? "");
const resolveSheetRef = value => {
  const sheetName=value.sheetName.replace(/''/g,"'");
  const sheet=data.sheets.find(item=>item.name.toLowerCase()===sheetName.toLowerCase());
  if(!sheet)throw Error("#REF!");
  return {sheet,ref:value.ref};
};
const isFormulaError = value => typeof value==="string" && /^#(?:DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|CYCLE|ERROR)$/.test(value);
const cellValue = (r,c,stack=[],sheet=activeSheet()) => {
  const raw=rawAt(r,c,sheet); if(!raw.startsWith("=")) return raw.trim()!=="" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
  const key=sheet.id+":"+r+":"+c; if(stack.includes(key))return "#CYCLE";
  try{return parseFormula(raw.slice(1),[...stack,key],sheet);}catch(error){return error&&error.message==="#REF!"?"#REF!":"#ERROR";}
};
const tokenize = source => {
  const out=[]; let i=0;
  while(i<source.length){
    if(/\s/.test(source[i])){i++;continue;}
    const rest=source.slice(i);
    const errorToken=rest.match(/^#(?:DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|CYCLE|ERROR)/i);
    if(errorToken){out.push({type:"error",value:errorToken[0].toUpperCase()});i+=errorToken[0].length;continue;}
    const qualified=rest.match(/^(?:'((?:[^']|'')+)'|([A-Za-z_][A-Za-z0-9_.]*))!(\$?[A-Z]{1,3}\$?[1-9]\d*)/i);
    if(qualified){out.push({type:"sheetref",value:{sheetName:qualified[1]||qualified[2],ref:qualified[3].replace(/\$/g,"").toUpperCase()}});i+=qualified[0].length;continue;}
    const m=rest.match(/^(?:(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|("(?:[^"]|"")*")|(\$?[A-Z]{1,3}\$?[1-9]\d*)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|<>|!=|==|[+\-*\/^%(),:<>]))/);
    if(!m)throw Error("Unexpected character");
    const raw=m[0]; let type="op",value=raw;
    if(m[1]!==undefined){type="number";value=Number(raw);}
    else if(m[2]!==undefined){type="string";value=m[2].slice(1,-1).replace(/""/g,'"');}
    else if(m[3]!==undefined){type="ref";value=raw.replace(/\$/g,"").toUpperCase();}
    else if(m[4]!==undefined){type="name";value=raw.toUpperCase();}
    out.push({type,value});i+=raw.length;
  }
  return out;
};
const parseFormula = (source,stack,sheet=activeSheet()) => {
  let t=tokenize(source),p=0;
  const peek=()=>t[p], take=()=>t[p++];
  const accept=v=>peek()&&peek().value===v?(p++,true):false;
  const expect=v=>{if(!accept(v))throw Error("Expected "+v);};
  const flatten=x=>Array.isArray(x)?x.flat(Infinity):[x];
  const numeric=x=>{if(isFormulaError(x))return x;if(x===""||x===null||x===undefined)return 0;if(typeof x==="boolean")return x?1:0;const n=Number(x);return Number.isFinite(n)?n:"#VALUE!";};
  const refVal=(ref,targetSheet=sheet)=>{const q=parseRef(ref);return cellValue(q.r,q.c,stack,targetSheet);};
  const compare=(a,op,b)=>{if(isFormulaError(a))return a;if(isFormulaError(b))return b;const x=typeof a==="number"?a:String(a).toLowerCase(),y=typeof b==="number"?b:String(b).toLowerCase();switch(op){case"=":case"==":return x===y;case"<>":case"!=":return x!==y;case">":return x>y;case"<":return x<y;case">=":return x>=y;case"<=":return x<=y;}};
  const primary=()=>{
    const token=take();if(!token)throw Error("Missing value");
    if(token.type==="number"||token.type==="string"||token.type==="error")return token.value;
    if(token.type==="ref"){
      if(accept(":")){const end=take();if(!end||end.type!=="ref")throw Error("Bad range");const a=parseRef(token.value),b=parseRef(end.value),rowStart=Math.min(a.r,b.r),rowEnd=Math.max(a.r,b.r),colStart=Math.min(a.c,b.c),colEnd=Math.max(a.c,b.c),rangeSize=(rowEnd-rowStart+1)*(colEnd-colStart+1);if(rangeSize>10000)return "#NUM!";return {__range:true,*[Symbol.iterator](){for(let r=rowStart;r<=rowEnd;r++)for(let c=colStart;c<=colEnd;c++)yield cellValue(r,c,stack);}};}
      return refVal(token.value);
    }
    if(token.type==="sheetref"){
      const target=resolveSheetRef(token.value);
      if(accept(":")){const end=take();if(!end||(end.type!=="ref"&&end.type!=="sheetref"))throw Error("Bad range");const endTarget=end.type==="sheetref"?resolveSheetRef(end.value):target;if(endTarget.sheet.id!==target.sheet.id)throw Error("#REF!");const endRef=end.type==="sheetref"?endTarget.ref:end.value;const a=parseRef(target.ref),b=parseRef(endRef),rowStart=Math.min(a.r,b.r),rowEnd=Math.max(a.r,b.r),colStart=Math.min(a.c,b.c),colEnd=Math.max(a.c,b.c),rangeSize=(rowEnd-rowStart+1)*(colEnd-colStart+1);if(rangeSize>10000)return "#NUM!";return {__range:true,*[Symbol.iterator](){for(let r=rowStart;r<=rowEnd;r++)for(let c=colStart;c<=colEnd;c++)yield cellValue(r,c,stack,target.sheet);}};}
      return refVal(target.ref,target.sheet);
    }
    if(token.type==="name"){
      if(token.value==="TRUE")return true;if(token.value==="FALSE")return false;
      if(!accept("("))throw Error("Unknown name");
      const fn=token.value;
      if(fn==="IF"){
        const ranges=[];let start=p,depth=0,cursor=p;
        for(;cursor<t.length;cursor++){
          const value=t[cursor].value;
          if(value==="(")depth++;
          else if(value===")"){if(depth===0){ranges.push(t.slice(start,cursor));break;}depth--;}
          else if(value===","&&depth===0){ranges.push(t.slice(start,cursor));start=cursor+1;}
        }
        if(cursor>=t.length)throw Error("Unclosed IF arguments");
        p=cursor+1;
        if(ranges.length<2||ranges.length>3)throw Error("IF requires two or three arguments");
        const condition=evaluateTokens(ranges[0]);
        if(isFormulaError(condition))return condition;
        const branch=condition?ranges[1]:ranges[2];
        return branch&&branch.length?evaluateTokens(branch):false;
      }
      const args=[];if(!accept(")")){do{args.push(expression())}while(accept(","));expect(")");}
      const aggregate=["SUM","AVERAGE","MIN","MAX","COUNT","COUNTA"].includes(fn);
      if(aggregate){let count=0,total=0,min=Infinity,max=-Infinity,nonEmpty=0;const visit=value=>{if(isFormulaError(value))return value;if(value&&value.__range){for(const item of value){const error=visit(item);if(error)return error;}return;}if(Array.isArray(value)){for(const item of value){const error=visit(item);if(error)return error;}return;}if(isFormulaError(value))return value;if(value!==""&&value!==null&&value!==undefined)nonEmpty++;if(typeof value==="number"&&Number.isFinite(value)){count++;total+=value;if(value<min)min=value;if(value>max)max=value;}return null;};for(const arg of args){const error=visit(arg);if(error)return error;}switch(fn){case"SUM":return total;case"AVERAGE":return count?total/count:0;case"MIN":return count?min:0;case"MAX":return count?max:0;case"COUNT":return count;case"COUNTA":return nonEmpty;}}
      const flattenValues=value=>value&&value.__range?[...value]:Array.isArray(value)?value.flat(Infinity):[value];
      const flat=args.flatMap(flattenValues), formulaError=flat.find(isFormulaError);if(formulaError)return formulaError;
      const wildcardMatches=(text,pattern)=>{
        let i=0,j=0,star=-1,mark=0;
        while(i<text.length){
          if(j<pattern.length&&(pattern[j]==="?"||pattern[j]===text[i])){i++;j++;}
          else if(j<pattern.length&&pattern[j]==="*"){star=j++;mark=i;}
          else if(star!==-1){j=star+1;i=++mark;}
          else return false;
        }
        while(pattern[j]==="*")j++;
        return j===pattern.length;
      };
      const criterionMatches=(value,criterion)=>{
        if(isFormulaError(value))return value;
        const raw=String(criterion??""), match=/^(>=|<=|<>|>|<|=)(.*)$/.exec(raw);
        const operator=match?match[1]:"=", expected=match?match[2]:raw;
        const actualText=String(value??""), expectedNumber=expected.trim()!==""?Number(expected):NaN;
        const actualNumber=typeof value==="number"?value:(actualText.trim()!==""?Number(actualText):NaN);
        if(Number.isFinite(actualNumber)&&Number.isFinite(expectedNumber)){
          switch(operator){case">=":return actualNumber>=expectedNumber;case"<=":return actualNumber<=expectedNumber;case">":return actualNumber>expectedNumber;case"<":return actualNumber<expectedNumber;case"<>":return actualNumber!==expectedNumber;default:return actualNumber===expectedNumber;}
        }
        const left=actualText.toLowerCase(),right=expected.toLowerCase();
        if(operator==="="||operator==="==")return right.includes("*")||right.includes("?")?wildcardMatches(left,right):left===right;
        switch(operator){case">=":return left>=right;case"<=":return left<=right;case">":return left>right;case"<":return left<right;case"<>":return left!==right;default:return left===right;}
      };
      const nums=flat.filter(v=>typeof v==="number"&&Number.isFinite(v));
      switch(fn){
        case"COUNTIF":{
          if(args.length!==2)return "#VALUE!";
          const values=flattenValues(args[0]);let count=0;
          for(const value of values){const matched=criterionMatches(value,args[1]);if(isFormulaError(matched))return matched;if(matched)count++;}
          return count;
        }
        case"SUMIF":{
          if(args.length<2||args.length>3)return "#VALUE!";
          const criteriaValues=flattenValues(args[0]),sumValues=args.length===3?flattenValues(args[2]):criteriaValues;let total=0;
          if(sumValues.length!==criteriaValues.length)return "#VALUE!";
          for(let index=0;index<criteriaValues.length;index++){
            const matched=criterionMatches(criteriaValues[index],args[1]);if(isFormulaError(matched))return matched;
            if(!matched)continue;
            const value=sumValues[index]??"";if(isFormulaError(value))return value;
            if(typeof value==="number"&&Number.isFinite(value))total+=value;
          }
          return Number.isFinite(total)?total:"#NUM!";
        }
        case"AVERAGEIF":{
          if(args.length<2||args.length>3)return "#VALUE!";
          const criteriaValues=flattenValues(args[0]),averageValues=args.length===3?flattenValues(args[2]):criteriaValues;
          if(averageValues.length!==criteriaValues.length)return "#VALUE!";
          let total=0,count=0;
          for(let index=0;index<criteriaValues.length;index++){
            const matched=criterionMatches(criteriaValues[index],args[1]);if(isFormulaError(matched))return matched;
            if(!matched)continue;
            const value=averageValues[index]??"";if(isFormulaError(value))return value;
            if(typeof value==="number"&&Number.isFinite(value)){total+=value;count++;}
          }
          return count?total/count:"#DIV/0!";
        }
        case"COUNTIFS":{
          if(args.length<2||args.length%2!==0)return "#VALUE!";
          const ranges=[];
          for(let index=0;index<args.length;index+=2){
            const values=flattenValues(args[index]);
            if(ranges.length&&values.length!==ranges[0].length)return "#VALUE!";
            ranges.push(values);
          }
          let count=0;
          for(let row=0;row<ranges[0].length;row++){
            let matches=true;
            for(let pair=0;pair<ranges.length;pair++){
              const matched=criterionMatches(ranges[pair][row],args[pair*2+1]);
              if(isFormulaError(matched))return matched;
              if(!matched){matches=false;break;}
            }
            if(matches)count++;
          }
          return count;
        }
        case"SUMIFS":
        case"AVERAGEIFS":{
          if(args.length<3||args.length%2!==1)return "#VALUE!";
          const resultValues=flattenValues(args[0]),criteriaRanges=[];
          for(let index=1;index<args.length;index+=2){
            const values=flattenValues(args[index]);
            if(values.length!==resultValues.length)return "#VALUE!";
            criteriaRanges.push({values,criterion:args[index+1]});
          }
          let total=0,count=0;
          for(let row=0;row<resultValues.length;row++){
            let matches=true;
            for(const range of criteriaRanges){
              const matched=criterionMatches(range.values[row],range.criterion);
              if(isFormulaError(matched))return matched;
              if(!matched){matches=false;break;}
            }
            if(!matches)continue;
            const value=resultValues[row];if(isFormulaError(value))return value;
            if(typeof value==="number"&&Number.isFinite(value)){total+=value;count++;}
          }
          if(fn==="SUMIFS")return Number.isFinite(total)?total:"#NUM!";
          return count?total/count:"#DIV/0!";
        }
        case"IF":return args[0]?args[1]:args[2]??false;
        case"AND":return flat.every(Boolean);
        case"OR":return flat.some(Boolean);
        case"NOT":return !args[0];
        case"ROUND":return Number(Number(args[0]||0).toFixed(Math.max(0,Math.min(10,Number(args[1]||0)))));
        case"ABS":return Math.abs(Number(args[0]||0));
        case"SQRT":{const n=numeric(args[0]);return isFormulaError(n)?n:n<0?"#NUM!":Math.sqrt(n);}
        case"POWER":{const a=numeric(args[0]),b=numeric(args[1]);if(isFormulaError(a))return a;if(isFormulaError(b))return b;const n=Math.pow(a,b);return Number.isFinite(n)?n:"#NUM!";}
        case"CONCAT":
        case"CONCATENATE":return flat.map(value=>String(value??"")).join("");
        case"LEN":return args.length===1?String(args[0]??"").length:"#VALUE!";
        case"LEFT":
        case"RIGHT":{
          if(args.length<1||args.length>2)return "#VALUE!";
          const count=args.length===1?1:Number(args[1]);
          if(!Number.isInteger(count)||count<0)return "#VALUE!";
          const value=String(args[0]??"");
          return fn==="LEFT"?value.slice(0,count):(count===0?"":value.slice(-count));
        }
        case"MID":{
          if(args.length!==3)return "#VALUE!";
          const start=Number(args[1]),count=Number(args[2]);
          if(!Number.isInteger(start)||start<1||!Number.isInteger(count)||count<0)return "#VALUE!";
          return String(args[0]??"").slice(start-1,start-1+count);
        }
        case"TRIM":return args.length===1?String(args[0]??"").replace(/ +/g," ").trim():"#VALUE!";
        case"PROPER":{
          if(args.length!==1)return "#VALUE!";
          return String(args[0]??"").toLowerCase().replace(/(^|[^A-Za-z0-9])([A-Za-z])/g,(_,prefix,letter)=>prefix+letter.toUpperCase());
        }
        case"UPPER":return args.length===1?String(args[0]??"").toUpperCase():"#VALUE!";
        case"LOWER":return args.length===1?String(args[0]??"").toLowerCase():"#VALUE!";
        default:return "#NAME?";
      }
    }
    if(token.value==="("){const v=expression();expect(")");return v;}
    if(token.value==="-"||token.value==="+"){const raw=unary();if(isFormulaError(raw))return raw;const v=numeric(raw);return isFormulaError(v)?v:token.value==="-"?-v:v;}
    throw Error("Invalid expression");
  };
  const unary=()=>primary();
  const power=()=>{let a=unary();if(isFormulaError(a))return a;if(accept("^")){const b=power();if(isFormulaError(b))return b;a=numeric(a);const exponent=numeric(b);if(isFormulaError(a))return a;if(isFormulaError(exponent))return exponent;const result=Math.pow(a,exponent);return Number.isFinite(result)?result:"#NUM!";}return a;};
  const product=()=>{let a=power();while(peek()&&["*","/","%"].includes(peek().value)){const op=take().value,b=power();if(isFormulaError(a))return a;if(isFormulaError(b))return b;a=numeric(a);const rhs=numeric(b);if(isFormulaError(a))return a;if(isFormulaError(rhs))return rhs;if((op==="/"||op==="%")&&rhs===0)return "#DIV/0!";const result=op==="*"?a*rhs:op==="/"?a/rhs:a%rhs;if(!Number.isFinite(result))return "#NUM!";a=result;}return a;};
  const sum=()=>{let a=product();while(peek()&&["+","-"].includes(peek().value)){const op=take().value,b=product();if(isFormulaError(a))return a;if(isFormulaError(b))return b;a=numeric(a);const rhs=numeric(b);if(isFormulaError(a))return a;if(isFormulaError(rhs))return rhs;const result=op==="+"?a+rhs:a-rhs;if(!Number.isFinite(result))return "#NUM!";a=result;}return a;};
  const expression=()=>{let a=sum();while(peek()&&[">","<",">=","<=","=","==","<>","!="].includes(peek().value)){const op=take().value;a=compare(a,op,sum());}return a;};
  const evaluateTokens=tokens=>{
    const previousTokens=t,previousPosition=p;
    try{t=tokens;p=0;const value=expression();if(p!==t.length)throw Error("Unexpected token");return value;}
    finally{t=previousTokens;p=previousPosition;}
  };
  const result=expression();if(p!==t.length)throw Error("Unexpected token");return result;
};
val = (r,c,stack=[]) => cellValue(r,c,stack);
const numberFormats = Object.freeze({general:"General",number:"#,##0.00",integer:"#,##0",percent:"0.00%",currency:"₹#,##0.00",date:"dd-mmm-yyyy",datetime:"dd-mmm-yyyy hh:mm",time:"hh:mm"});
const normalizeNumberFormat = value => {
  const compact=String(value||"").trim().toLowerCase().replace(/\s/g,"");
  if(!compact||compact==="general")return "general";
  if(["#,##0.00","0.00"].includes(compact))return "number";
  if(["#,##0","0"].includes(compact))return "integer";
  if(["0%","0.0%","0.00%"].includes(compact))return "percent";
  if(compact.includes("₹")||compact.includes("inr")||compact.includes("$"))return "currency";
  const pattern=compact.replace(/"[^"]*"/g,"").replace(/\\./g,"").replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/g,"");
  const hasClock=/[hs]/.test(pattern),hasCalendar=/[yd]/.test(pattern)||(!hasClock&&/[m]/.test(pattern));
  if(hasClock&&hasCalendar)return "datetime";
  if(hasClock)return "time";
  if(hasCalendar)return "date";
  return "";
};
const styleFor = (r,c) => activeSheet().styles[r+":"+c] || {};
const formatNumber = (value, format) => {
  const n=Number(value);if(!Number.isFinite(n))return String(value??"");
  if(format==="number")return new Intl.NumberFormat("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  if(format==="integer")return new Intl.NumberFormat("en-IN",{maximumFractionDigits:0}).format(n);
  if(format==="percent")return new Intl.NumberFormat("en-IN",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  if(format==="currency")return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  if(["date","datetime","time"].includes(format)&&n>=0&&n<=2958465){
    const date=new Date(Date.UTC(1899,11,30)+n*86400000);
    if(Number.isFinite(date.getTime())){
      const options=format==="date"?{day:"2-digit",month:"short",year:"numeric"}:format==="time"?{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}:{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
      return new Intl.DateTimeFormat("en-IN",{...options,timeZone:"UTC"}).format(date);
    }
  }
  return String(Number(n.toPrecision(12)));
};
const displayValue = (r,c) => {
  const v=cellValue(r,c),format=styleFor(r,c).numberFormat||"general";
  return typeof v==="number"&&Number.isFinite(v)?formatNumber(v,format):String(v??"");
};
const safeColor = v => /^#[0-9a-f]{6}$/i.test(v||"")?v:"";
const renderTabs = () => {
  const host=byId("sheetTabs");if(!host)return;host.innerHTML="";
  data.sheets.forEach(s=>{const b=document.createElement("button");b.type="button";b.textContent=s.name;b.className=s.id===activeSheetId?"active":"";b.setAttribute("aria-pressed",s.id===activeSheetId?"true":"false");b.onclick=()=>switchSheet(s.id);host.append(b);});
};
const updateFormulaBar = (r,c) => {
  selectedCell={r,c};const formula=byId("formulaInput");if(formula)formula.value=rawAt(r,c);
  const address=byId("cellAddress");if(address)address.textContent=colLetters(c)+(r+1);
  const st=styleFor(r,c);if(byId("fontBold"))byId("fontBold").classList.toggle("active",!!st.bold);
  if(byId("fontItalic"))byId("fontItalic").classList.toggle("active",!!st.italic);
  if(byId("fontColor"))byId("fontColor").value=safeColor(st.color)||"#172033";
  if(byId("fillColor"))byId("fillColor").value=safeColor(st.background)||"#ffffff";
  if(byId("numberFormat"))byId("numberFormat").value=st.numberFormat||"general";
  if(byId("cellBorder"))byId("cellBorder").classList.toggle("active",!!st.border);
};
const saveActive = () => {data.sheet=activeSheet().cells;persist();};
const setCell = (r,c,value) => {const s=activeSheet();while(s.cells.length<=r)s.cells.push(Array(cols).fill(""));while(s.cells[r].length<=c)s.cells[r].push("");s.cells[r][c]=value;saveActive();renderSheet();};
const renderSheet = () => {
  syncSheet();const s=activeSheet(),table=byId("sheetTable");if(!table)return;
  renderTabs();
  const filter=(byId("sheetFilter")?.value||"").trim().toLowerCase();
  const mergeStarts=new Map(),mergeCovered=new Set();
  (s.merges||[]).forEach(range=>{const bounds=mergeBounds(range);if(!bounds||bounds.r+bounds.rowSpan>rows||bounds.c+bounds.colSpan>cols)return;mergeStarts.set(bounds.r+":"+bounds.c,bounds);for(let mr=bounds.r;mr<bounds.r+bounds.rowSpan;mr++)for(let mc=bounds.c;mc<bounds.c+bounds.colSpan;mc++)if(mr!==bounds.r||mc!==bounds.c)mergeCovered.add(mr+":"+mc);});
  let out='<thead><tr><th class="rowhead">#</th>'+Array.from({length:cols},(_,c)=>'<th>'+colLetters(c)+'</th>').join("")+'</tr></thead><tbody>';
  for(let r=0;r<rows;r++){
    const rowText=s.cells[r].map((v,c)=>String(cellValue(r,c))).join(" ").toLowerCase();
    const hidden=filter&&!rowText.includes(filter);
    out+='<tr data-row="'+r+'"'+(hidden?' style="display:none"':"")+'><th class="rowhead">'+(r+1)+'</th>';
    for(let c=0;c<cols;c++){
      if(mergeCovered.has(r+":"+c))continue;
      const merge=mergeStarts.get(r+":"+c);
      const st=styleFor(r,c),css=[];
      if(st.bold)css.push("font-weight:700");if(st.italic)css.push("font-style:italic");
      if(st.align&&["left","center","right"].includes(st.align))css.push("text-align:"+st.align);
      if(safeColor(st.color))css.push("color:"+st.color);if(safeColor(st.background))css.push("background-color:"+st.background);
      if(st.border)css.push("box-shadow:inset 0 0 0 1px #9aa7c1");
      const raw=rawAt(r,c),shown=displayValue(r,c);
      out+='<td'+(merge?' colspan="'+merge.colSpan+'" rowspan="'+merge.rowSpan+'"':'')+'><input data-r="'+r+'" data-c="'+c+'" aria-label="'+colLetters(c)+(r+1)+'" value="'+escapeHtml(shown)+'" style="'+css.join(";")+'" title="'+escapeHtml(raw)+'"></td>';
    }out+="</tr>";
  }out+="</tbody>";table.innerHTML=out;
  table.querySelectorAll("input[data-r]").forEach(input=>{
    const r=Number(input.dataset.r),c=Number(input.dataset.c);
    input.onfocus=()=>{updateFormulaBar(r,c);const raw=rawAt(r,c);if(raw.startsWith("=")||styleFor(r,c).numberFormat)input.value=raw;};
    input.onblur=()=>{if(input.value===rawAt(r,c))input.value=displayValue(r,c);};
    input.onchange=()=>setCell(r,c,input.value);
    input.onclick=()=>updateFormulaBar(r,c);
    input.onkeydown=e=>{if(e.key==="Enter"||e.key==="Tab"){e.preventDefault();const nr=Math.max(0,Math.min(rows-1,r+(e.key==="Enter"?1:0))),nc=Math.max(0,Math.min(cols-1,c+(e.key==="Tab"?1:0)));const next=table.querySelector('input[data-r="'+nr+'"][data-c="'+nc+'"]');if(next)next.focus();}};
  });
  const name=byId("sheetName");if(name)name.value=s.name;
  const status=byId("sheetStatus");if(status)status.textContent=rows+" × "+cols+" cells • "+data.sheets.length+" worksheet(s) • formulas enabled";
  updateFormulaBar(selectedCell.r<rows?selectedCell.r:0,selectedCell.c<cols?selectedCell.c:0);
};
const switchSheet = id => {activeSheetId=id;syncSheet();selectedCell={r:0,c:0};persist();renderSheet();};
const addWorksheet = () => {const n=data.sheets.length+1,s={id:"sheet-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),name:"Sheet"+n,cells:sheetDefaults(),styles:{}};data.sheets.push(s);switchSheet(s.id);persist();};
const deleteWorksheet = () => {if(data.sheets.length===1){alert("A workbook must keep at least one worksheet.");return;}if(!confirm("Delete worksheet '"+activeSheet().name+"'? This cannot be undone unless you have a backup."))return;data.sheets=data.sheets.filter(s=>s.id!==activeSheetId);activeSheetId=data.sheets[0].id;syncSheet();persist();renderSheet();};
const applyStyle = patch => {const s=activeSheet(),key=selectedCell.r+":"+selectedCell.c;s.styles[key]={...(s.styles[key]||{}),...patch};saveActive();renderSheet();};
const sortSelectedColumn = () => {const s=activeSheet(),c=selectedCell.c,decorated=s.cells.map((row,i)=>({row,index:i,style:Object.fromEntries(Object.entries(s.styles).filter(([k])=>k.startsWith(i+":")).map(([k,v])=>[k.slice(k.indexOf(":")+1),v]))}));sortDescending=!sortDescending;decorated.sort((a,b)=>{const x=cellSort(a.row[c],a.index),y=cellSort(b.row[c],b.index);return (x<y?-1:x>y?1:a.index-b.index)*(sortDescending?-1:1);});s.cells=decorated.map(x=>x.row);s.styles={};decorated.forEach((item,r)=>Object.entries(item.style).forEach(([col,st])=>s.styles[r+":"+col]=st));saveActive();renderSheet();};
const cellSort = (row,index) => {const raw=String(row[selectedCell.c]??"");const v=raw.startsWith("=")?cellValue(index,selectedCell.c):raw;const n=Number(v);return String(v).trim()!==""&&Number.isFinite(n)?n:String(v).toLowerCase();};
const csvSerialize = (cells, evaluate) => cells.map((row,r) => row.map((raw,c) => {
  const value = String(String(raw ?? "").startsWith("=") ? evaluate(r,c) : raw ?? "");
  const safe = /^[=+@\t\r]/.test(value) || /^-[^0-9.]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g,'""') + '"';
}).join(",")).join("\r\n");
const bind = () => {
  byId("addWorksheet").onclick=addWorksheet;byId("deleteWorksheet").onclick=deleteWorksheet;
  byId("renameWorksheet").onclick=()=>{const name=prompt("Worksheet name",activeSheet().name);if(name&&name.trim()){activeSheet().name=name.trim().slice(0,31);persist();renderSheet();}};
  byId("sheetName").onchange=e=>{activeSheet().name=e.target.value.trim().slice(0,31)||"Sheet";persist();renderTabs();};
  byId("formulaInput").onchange=e=>setCell(selectedCell.r,selectedCell.c,e.target.value);
  byId("fontBold").onclick=()=>applyStyle({bold:!styleFor(selectedCell.r,selectedCell.c).bold});
  byId("fontItalic").onclick=()=>applyStyle({italic:!styleFor(selectedCell.r,selectedCell.c).italic});
  byId("fontColor").oninput=e=>applyStyle({color:e.target.value});
  byId("fillColor").oninput=e=>applyStyle({background:e.target.value});
  byId("alignCells").onchange=e=>applyStyle({align:e.target.value});
  byId("numberFormat").onchange=e=>applyStyle({numberFormat:e.target.value});
  byId("cellBorder").onclick=()=>applyStyle({border:!styleFor(selectedCell.r,selectedCell.c).border});
  byId("sheetFilter").oninput=renderSheet;
  byId("sortColumn").onclick=sortSelectedColumn;
  byId("clearFilter").onclick=()=>{byId("sheetFilter").value="";renderSheet();};
  byId("addRow").onclick=()=>{activeSheet().cells.push(Array(cols).fill(""));saveActive();renderSheet();};
  byId("addCol").onclick=()=>{activeSheet().cells.forEach(r=>r.push(""));saveActive();renderSheet();};
  const oldCsv=byId("csvFile").onchange;
  byId("csvFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(!window.confirm("Importing this CSV will replace the currently selected worksheet and its cell formatting. Export a workbook backup first if you want to keep it. Continue?"))return;const parsed=csvParse(await f.text());if(!parsed.length)throw Error("No rows found");const ncols=Math.max(1,...parsed.map(r=>r.length));activeSheet().cells=parsed.map(r=>Array.from({length:ncols},(_,i)=>r[i]||""));activeSheet().styles={};saveActive();renderSheet();}catch(err){alert("Could not import CSV: "+err.message);}finally{e.target.value="";}};
  byId("csvExport").onclick=()=>{const csv=csvSerialize(activeSheet().cells,(r,c)=>cellValue(r,c));download((activeSheet().name||"sheet")+".csv",csv,"text/csv;charset=utf-8");};
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{bind();renderSheet();},{once:true});else{bind();renderSheet();}
window.OpenCreativeSheets={
  numberFormats,normalizeNumberFormat,formatNumber,serializeCsv:()=>csvSerialize(activeSheet().cells,(r,c)=>cellValue(r,c)),
  getWorkbook:()=>data.sheets.map(s=>({name:s.name,cells:s.cells,styles:s.styles,merges:[...(s.merges||[])]})),
  evaluateCell:(r,c)=>cellValue(Number(r),Number(c)),
  setWorkbook:sheets=>{if(!Array.isArray(sheets)||!sheets.length)throw Error("Workbook needs at least one sheet");data.sheets=sheets.map((s,i)=>({id:"import-"+i+"-"+Date.now(),name:String(s.name||"Sheet"+(i+1)).slice(0,31),cells:s.cells,styles:s.styles||{},merges:Array.isArray(s.merges)?s.merges.filter(value=>mergeBounds(value)):[]}));activeSheetId=data.sheets[0].id;syncSheet();persist();renderSheet();},
  setImportedStyles:(sheetIndex,styles)=>{if(data.sheets[sheetIndex])data.sheets[sheetIndex].styles=styles||{};persist();renderSheet();}
};
})();