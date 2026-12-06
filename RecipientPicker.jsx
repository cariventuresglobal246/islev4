import {useEffect,useState} from 'react';
import {Search,UserRoundCheck} from 'lucide-react';
import {operatorRequest} from './lib/approvalAccess';
export default function RecipientPicker({selected,onSelect,label='Find an app user'}){
  const [query,setQuery]=useState(''),[users,setUsers]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
  useEffect(()=>{
    if(selected||query.trim().length<3){setUsers([]);setLoading(false);return;}
    let cancelled=false;const timer=setTimeout(async()=>{
      setLoading(true);setError('');
      try{const data=await operatorRequest(`/users?q=${encodeURIComponent(query.trim())}`,{owner:true});if(!cancelled)setUsers(data.users||[]);}
      catch(next){if(!cancelled)setError(next.message);}finally{if(!cancelled)setLoading(false);}
    },250);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[query,selected]);
  return <div className="entity-recipient-picker">
    <label>{label}<span className="entity-recipient-search"><Search size={18} aria-hidden="true"/><input value={query} onChange={event=>{setQuery(event.target.value);onSelect(null);}} placeholder="Type at least 3 letters of their name" autoComplete="off"/></span></label>
    {loading&&<small role="status">Searching registered users…</small>}{error&&<small role="alert">{error}</small>}
    {!selected&&query.trim().length>=3&&!loading&&!error&&<div className="entity-recipient-results" role="group" aria-label="Matching users">{users.length?users.map(user=><button type="button" key={user.id} onClick={()=>{onSelect(user);setQuery(user.name);setUsers([]);}}><UserRoundCheck size={17}/><span><strong>{user.name}</strong><small>@{user.username}</small></span></button>):<small>No matching registered user. Try another name.</small>}</div>}
    {selected&&<p className="entity-recipient-picked"><UserRoundCheck size={17}/> Selected: <strong>{selected.name}</strong> <small>@{selected.username}</small></p>}
  </div>;
}
