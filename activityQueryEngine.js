export function filterActivities(activities, options = {}) {

  let results = [...activities]

  if(options.parish){
    results = results.filter(a =>
      a.meeting_point_address?.toLowerCase().includes(options.parish)
    )
  }

  if(options.category){
    results = results.filter(a =>
      a.category?.toLowerCase() === options.category
    )
  }

  if(options.intent === "CHEAPEST"){
    results = results.sort((a,b)=>(a.base_price||0)-(b.base_price||0))
  }

  if(options.intent === "LUXURY"){
    results = results.sort((a,b)=>(b.base_price||0)-(a.base_price||0))
  }

  if(options.intent === "FAMILY"){
    results = results.filter(a => (a.min_age || 0) <= 6)
  }

  return results.slice(0,5)
}