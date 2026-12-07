import {EditorView,lineNumbers,highlightActiveLineGutter,highlightSpecialChars,drawSelection,dropCursor,rectangularSelection,crosshairCursor,highlightActiveLine} from '@codemirror/view';
import {history,defaultKeymap,historyKeymap,indentWithTab} from '@codemirror/commands';
import {highlightSelectionMatches,searchKeymap,search,openSearchPanel,closeSearchPanel,gotoLine} from '@codemirror/search';
import {closeBrackets,autocompletion,closeBracketsKeymap,completionKeymap} from '@codemirror/autocomplete';
import {lintKeymap,setDiagnostics} from '@codemirror/lint';
import {EditorState, Compartment} from '@codemirror/state';
import {keymap} from '@codemirror/view';
import {HighlightStyle, syntaxHighlighting, StreamLanguage, foldGutter, indentOnInput, indentUnit, defaultHighlightStyle, bracketMatching, foldKeymap, ensureSyntaxTree} from '@codemirror/language';
import {tags as t} from '@lezer/highlight';
import {php} from '@codemirror/lang-php';
import {javascript} from '@codemirror/lang-javascript';
import {html} from '@codemirror/lang-html';
import {css} from '@codemirror/lang-css';
import {json} from '@codemirror/lang-json';
import {python} from '@codemirror/lang-python';
import {markdown} from '@codemirror/lang-markdown';
import {sql} from '@codemirror/lang-sql';
import {yaml} from '@codemirror/lang-yaml';
import {xml} from '@codemirror/lang-xml';
import {cpp} from '@codemirror/lang-cpp';
import {java} from '@codemirror/lang-java';
import {rust} from '@codemirror/lang-rust';
import {shell} from '@codemirror/legacy-modes/mode/shell';
import {dockerFile} from '@codemirror/legacy-modes/mode/dockerfile';
import {go} from '@codemirror/legacy-modes/mode/go';
import {ruby} from '@codemirror/legacy-modes/mode/ruby';
import {toml} from '@codemirror/legacy-modes/mode/toml';
import {minimapExtension} from './minimap.mjs';
const portugol=StreamLanguage.define({startState:()=>({comment:false}),token(stream,state){
 if(state.comment){if(stream.skipTo('*/')){stream.match('*/');state.comment=false;}else stream.skipToEnd();return 'comment';}
 if(stream.eatSpace())return null;if(stream.match('//')){stream.skipToEnd();return 'comment';}if(stream.match('/*')){state.comment=true;return 'comment';}
 if(stream.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/))return 'string';
 if(stream.match(/\d+(?:\.\d+)?/))return 'number';
 if(stream.match(/\b(?:programa|funcao|inicio|se|senao|para|enquanto|faca|escolha|caso|contrario|pare|retorne|inclua|biblioteca|leia|escreva|e|ou|nao)\b/))return 'keyword';
 if(stream.match(/\b(?:inteiro|real|cadeia|caracter|logico|vazio|const)\b/))return 'typeName';if(stream.match(/\b(?:verdadeiro|falso)\b/))return 'atom';
 if(stream.match(/[A-Za-z_]\w*/))return 'variableName';if(stream.match(/[+*/%<>=!&|-]+/))return 'operator';stream.next();return null;
}});
const languages = [
 ['PHP', /\.(php|phtml|blade\.php)$/i, () => php()],
 ['TypeScript', /\.(ts|mts|cts|tsx)$/i, () => javascript({typescript:true,jsx:true})],
 ['JavaScript', /\.(js|mjs|cjs|jsx)$/i, () => javascript({jsx:true})],
 ['HTML', /\.(html?|vue|svelte)$/i, html],
 ['CSS', /\.(css|scss|less)$/i, css],
 ['JSON', /\.json$/i, json],
 ['Python', /\.py$/i, python],
 ['Portugol', /\.por$/i, () => portugol],
 ['Markdown', /\.(md|markdown)$/i, markdown],
 ['SQL', /\.sql$/i, sql],
 ['YAML', /\.ya?ml$/i, yaml],
 ['XML', /\.(xml|svg)$/i, xml],
 ['C/C++', /\.(c|h|cpp|hpp|cc|cxx)$/i, cpp],
 ['Java', /\.java$/i, java],
 ['Rust', /\.rs$/i, rust],
 ['Shell', /\.(sh|bash|zsh)$/i, () => StreamLanguage.define(shell)],
 ['Dockerfile', /(^|\/)Dockerfile(?:\..*)?$/i, () => StreamLanguage.define(dockerFile)],
 ['Go', /\.go$/i, () => StreamLanguage.define(go)],
 ['Ruby', /\.rb$/i, () => StreamLanguage.define(ruby)],
 ['TOML', /\.toml$/i, () => StreamLanguage.define(toml)]
];
export function languageFor(path) { return languages.find(l => l[1].test(path)) || ['Texto',null,()=>[]]; }
const highlighting=syntaxHighlighting(HighlightStyle.define([
 {tag:[t.keyword,t.controlKeyword,t.moduleKeyword,t.modifier,t.operatorKeyword],color:'var(--syntax-keyword)'},
 {tag:[t.string,t.special(t.string),t.regexp,t.escape],color:'var(--syntax-string)'},
 {tag:[t.number,t.bool,t.null,t.atom],color:'var(--syntax-number)'},
 {tag:[t.comment,t.lineComment,t.blockComment],color:'var(--syntax-comment)',fontStyle:'italic'},
 {tag:[t.typeName,t.className,t.namespace,t.definition(t.typeName)],color:'var(--syntax-type)'},
 {tag:[t.function(t.variableName),t.function(t.propertyName),t.definition(t.variableName)],color:'var(--syntax-function)'},
 {tag:[t.variableName,t.propertyName,t.attributeName,t.name],color:'var(--syntax-variable)'},
 {tag:[t.operator,t.punctuation,t.bracket,t.separator],color:'var(--syntax-operator)'},
 {tag:[t.tagName,t.heading,t.link],color:'var(--syntax-keyword)'},
 {tag:t.invalid,color:'var(--bad)'}
]));
const theme=EditorView.theme({
 '&':{height:'100%',fontSize:'13px',backgroundColor:'var(--bg)',color:'var(--text)'},
 '.cm-scroller':{fontFamily:'var(--mono)',lineHeight:'1.65',overflow:'auto',scrollbarWidth:'thin',overscrollBehavior:'contain'},
 '.cm-content':{padding:'12px 0',caretColor:'var(--accent)'},
 '.cm-line':{padding:'0 14px'},
 '.cm-gutters':{backgroundColor:'var(--bg)',color:'var(--faint)',borderRight:'1px solid var(--line)',paddingRight:'5px'},
 '.cm-lineNumbers .cm-gutterElement':{minWidth:'38px',paddingRight:'8px'},
 '.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'var(--surface2)'},
 '.cm-selectionBackground':{background:'var(--accent-bg) !important'},
 '&.cm-focused':{outline:'none'},
 '.cm-panels':{background:'var(--surface)',color:'var(--text)'},
 '.cm-searchMatch':{background:'var(--accent-bg)',outline:'1px solid var(--accent)'},
 '.cm-textfield,.cm-button':{background:'var(--surface2)',color:'var(--text)',border:'1px solid var(--line-hover)',borderRadius:'4px'},
 '.cm-tooltip':{background:'var(--surface)',color:'var(--text)',borderColor:'var(--line-hover)'}
});
const editorSetup=[lineNumbers(),highlightActiveLineGutter(),highlightSpecialChars(),history(),foldGutter(),drawSelection(),dropCursor(),EditorState.allowMultipleSelections.of(true),indentOnInput(),syntaxHighlighting(defaultHighlightStyle,{fallback:true}),bracketMatching(),closeBrackets(),autocompletion(),rectangularSelection(),crosshairCursor(),highlightActiveLine(),highlightSelectionMatches(),search({top:true}),keymap.of([...closeBracketsKeymap,...defaultKeymap,...historyKeymap,...foldKeymap,...completionKeymap,...lintKeymap,...searchKeymap.filter(k=>!['Mod-f','Mod-g','Mod-Alt-g'].includes(k.key)),indentWithTab])];
const phrases={'Find':'Buscar','Replace':'Substituir por','next':'Próximo','previous':'Anterior','all':'Selecionar todos','match case':'Maiúsculas/minúsculas','regexp':'Regex','by word':'Palavra inteira','replace':'Substituir','replace all':'Substituir todos','close':'Fechar','Go to line':'Ir para linha','go':'Ir'};
export function create(parent,session,callbacks) {
 const readOnly=new Compartment(),wrap=new Compartment(),localeCompartment=new Compartment(),indentCompartment=new Compartment(),minimapCompartment=new Compartment();let minimapEnabled=session.minimap===true;let indentSettings=session.editorPrefs||{tabSize:4,insertSpaces:true};const indentExtensions=p=>[EditorState.tabSize.of(p.tabSize),indentUnit.of(p.insertSpaces?' '.repeat(p.tabSize):'\t')];
 const localizedPhrases=()=>Object.fromEntries(Object.entries(phrases).map(([key,value])=>[key,globalThis.JubartI18n?.text(value)||value]));
 const localizedExtensions=()=>[EditorState.phrases.of(localizedPhrases()),EditorView.contentAttributes.of({'aria-label':globalThis.JubartI18n?.text('Editor de código')||'Editor de código',spellcheck:'false'})];
 const language=languageFor(session.path);
 const notify=view=>{const pos=view.state.selection.main.head,line=view.state.doc.lineAt(pos);callbacks.onPosition(line.number,pos-line.from+1,view.state.doc.lines);};
 const eol=session.text.includes('\r\n')&&!session.text.replace(/\r\n/g,'').includes('\n')?'\r\n':'\n';
 const view=new EditorView({parent,state:EditorState.create({doc:session.text,extensions:[
  (session.learning?keymap.of([{key:'Mod-s',run:()=>{callbacks.onSave?.();return true;}},{key:'Mod-f',run:()=>{openSearchPanel(view);return true;}},{key:'Mod-h',run:()=>{openSearchPanel(view);return true;}}]):[]),editorSetup,localeCompartment.of(localizedExtensions()),minimapCompartment.of(minimapEnabled?minimapExtension:[]),theme,highlighting,language[2](),EditorView.cspNonce.of('jubart-editor-style'),EditorState.lineSeparator.of(eol),indentCompartment.of(indentExtensions(indentSettings)),
  readOnly.of(EditorState.readOnly.of(!session.editing)),wrap.of(session.wrap?EditorView.lineWrapping:[]),
  EditorView.updateListener.of(update=>{if(update.docChanged)callbacks.onChange(update.state.sliceDoc());if(update.selectionSet||update.docChanged)notify(update.view);})
 ]})});
 notify(view);
 return {view,session,callbacks,language:language[0],syntaxError(){if(!session.learning||language[0]==='Portugol')return null;const tree=ensureSyntaxTree(view.state,view.state.doc.length,100);if(!tree)return null;let first=null;tree.iterate({enter(node){if(!first&&node.type.isError)first={line:view.state.doc.lineAt(node.from).number};}});return first;},diagnostics(items){view.dispatch(setDiagnostics(view.state,items.map(item=>{const line=view.state.doc.line(Math.max(1,Math.min(view.state.doc.lines,item.line||1)));return {from:line.from,to:line.to,severity:'error',message:item.message};})));},minimap(value){value=!!value;if(value===minimapEnabled)return;minimapEnabled=value;view.dispatch({effects:minimapCompartment.reconfigure(value?minimapExtension:[])});view.requestMeasure();},localize(){closeSearchPanel(view);view.dispatch({effects:localeCompartment.reconfigure(localizedExtensions())});},edit(value){view.dispatch({effects:readOnly.reconfigure(EditorState.readOnly.of(!value))});},wrap(value){view.dispatch({effects:wrap.reconfigure(value?EditorView.lineWrapping:[])});},indent(p){if(!p||p.tabSize===indentSettings.tabSize&&p.insertSpaces===indentSettings.insertSpaces)return;indentSettings={...p};view.dispatch({effects:indentCompartment.reconfigure(indentExtensions(indentSettings))});},position(){notify(view);},showSearch(replace=false){if(replace)closeSearchPanel(view);openSearchPanel(view);if(replace)view.dom.querySelector('input[name="replace"]')?.focus();},gotoLine(){gotoLine(view);},goto(line,column=1,length=0){const l=view.state.doc.line(Math.max(1,Math.min(view.state.doc.lines,line||1))),start=Math.min(l.to,l.from+Math.max(0,column-1));view.dispatch({selection:{anchor:start,head:Math.min(start+length,l.to)},scrollIntoView:true});view.focus();}};
}
