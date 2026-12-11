/* eslint-disable class-methods-use-this */
import { Registry } from './registry.js';

function _names(item) {
  let lastnames = '';
  let firstnames = '';
  let ton = '';
  if(item.lastname && item.lastname != null) {
    lastnames = item.lastname;
  }
  else if (item.lastname == null && item.title_of_nobility != null)
    ton = ', ' + item.title_of_nobility;
  else
    lastnames = 'NN, '
  if (item.firstname && item.firstname != null && item.lastname && item.lastname != null) {
    firstnames = ', ' + item.firstname;
  }
  else if (item.firstname && item.firstname != null && item.lastname == null) {
    firstnames = item.firstname;

  }
  else if (item.firstname == null && item.lastname != null)
    firstnames = ', NN';
  else {
    firstnames = 'NN';
  }
  return `${lastnames}${firstnames}${ton}`;
}
function _details(item) {
  console.log("ITEM", item)
  let profession = '';
  if (item.professions && item.professions.map(p => p.name.de) != null) {
    profession = item.professions.map(p =>p.name.de).join(', ');
  }
  const dates = [];
  if (item.birthday && item.birthday != null) {
    dates.push('*');
    dates.push(item.birthday);
    dates.push(', ');
  }
  if (item.deathday && item.deathday != null) {    
    dates.push('✝')
    dates.push(item.deathday);
  }
  if (dates.length > 0) {
    return `${dates.join('')}${profession ? `; ${profession}` : ''}`;
  }
  return `${profession}`;
}

/**
 * Uses https://fpb.saw-leipzig.de/api to query FPB
 */
export class FPB_Persons extends Registry {
  
  query(key) {
    const results = [];
    return new Promise((resolve) => {
        fetch(`https://fpb.saw-leipzig.de/api/person/search/?q=${key}`)
        .then((response) => {
          if (response.ok) {
           
            return response.json();
          }
          return Promise.reject();
        })
        .then((json) => {
            json.persons.forEach((item) => {  
              let name = '';
              if (item.name != null) {
                name = item.name;
              } else name = '';      
            const result = {
                register: this._register,
                id: (this._prefix ? `${this._prefix}-${item.pid}` : item.pid),
                label: _names(item),
                link: `https://fpb.saw-leipzig.de/${encodeURIComponent(item.pid)}/json-ld/`,
                details: _details(item),
                strings: name,
                provider: 'FPB'
            };
            results.push(result);
            });
            resolve({
                totalItems: json.totalItems,
                items: results,
            });
        })
    })
  }

  /**
   * Retrieve a raw JSON record for the given key as returned by the endpoint.
   *
   * @param {string} key the key to look up
   * @returns {Promise<any>} promise resolving to the JSON record returned by the endpoint
   */
  async getRecord(key) {
    const id = this._prefix ? key.substring(this._prefix.length + 1) : key;
    return fetch(`https://fpb.saw-leipzig.de/${encodeURIComponent(id)}/json-ld/`)
      .then((response) => {
        if (response.ok) {
          return response.json();
        }
        return Promise.reject();
      })
      .then((json) => {       
        console.log("JSON IDENTIFIER:", json);
        const output = Object.assign({}, json);
        console.log("JSON", json)
        if (json.name && json.name != null) {
            output.name = json.name;} 
        else {output.name = 'NN'}
        output.link = json.identifier;
        if (json.birthDate && json.birthDate != null) {
          output.birthDate = json.birthDate;
        }
        const birthPlaceName = json.birthPlace?.name?.find(n => n['@language'] === 'de')?.['@value'];
        if (birthPlaceName) {
          output.birthPlace = birthPlaceName;
        }
        if (json.birthPlace != null && json.birthPlace.latitude != null) {
          output.birthLat = json.birthPlace.latitude.toString();
        }
        if (json.birthPlace != null && json.birthPlace.longitude != null) {
          output.birthLng = json.birthPlace.longitude.toString();
        }
        if (json.deathDate && json.deathDate != null) {
          output.deathDate = json.deathDate;
        }
        const deathPlaceName = json.deathPlace?.name?.find(n => n['@language'] === 'de')?.['@value'];
        if (deathPlaceName) {
          output.deathPlace = deathPlaceName;
        }
        if (json.deathPlace != null && json.deathPlace.latitude != null) {
          output.deathLat = json.deathPlace.latitude.toString();
        }
        if (json.deathPlace != null && json.deathPlace.longitude != null) {
          output.deathLng = json.deathPlace.longitude.toString();
        }

        const baptismEvent = json.lifeEvent?.find(event => event?.name?.some(n => n['@language'] === 'de' && n['@value'] === 'Taufe'));
        if(baptismEvent) {
          output.baptismEvent = baptismEvent;
          const hasStartDate = !!baptismEvent.startDate;
          const location = baptismEvent.location;
          const locationName = !!location?.name?.find(n => n['@language'] === 'de')?.['@value'];
          const hasCoordinates = location?.latitude != null && location?.longitude != null;
          if(hasStartDate) {
            output.baptismDate = baptismEvent.startDate;
          }
          if(locationName) {
            output.baptismPlace = locationName;
          }
          if(location && hasCoordinates) {
            output.baptismLat = location.latitude.toString();
            output.baptismLng = location.longitude.toString();
          }

        }
        const burialEvent = json.lifeEvent?.find(event => event?.name?.some(n => n['@language'] === 'de' && n['@value'] === 'Beerdigung'));
        if(burialEvent) {
          output.burialEvent = burialEvent;
          const hasStartDate = !!burialEvent.startDate;
          const location = burialEvent.location;
          const locationName = !!location?.name?.find(n => n['@language'] === 'de')?.['@value'];
          const hasCoordinates = !!(location?.latitude && location?.longitude);
          if(hasStartDate) {
            output.burialDate = burialEvent.startDate;
          }
          if(locationName) {
            output.burialPlace = locationName;
          }
          if(location && hasCoordinates) {
            output.burialLat = location.latitude.toString();
            output.burialLng = location.longitude.toString();
          }
        }
        if (Array.isArray(json.jobTitle)) {
          const germanProfessions = json.jobTitle.map(p => p?.name?.find(n => n['@language'] === 'de')?.['@value']).filter(Boolean);
          if (germanProfessions.length > 0) {
            output.professionOrOccupation = germanProfessions;
          }
        }
        if (json.sameAs && Array.isArray(json.sameAs)) {
            const gnd = json.sameAs.find(url => url.includes("d-nb.info/gnd/"));
            const bdid = json.sameAs.find(url => url.includes("bach-digital.de/"));
            console.log("GND", gnd)
            if (gnd) {
                output.gnd = gnd;
            }

            if (bdid) {
                output.bdid = bdid;
            }
        }
        console.log("OUTPUT", output.id)
        return output;
      })
      .catch(() => Promise.reject());
  }

  info(key, container) {
    if (!key) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      this.getRecord(key)
      .then((json) => {   
        console.log("RECORD", json);
        let info = this.infoPerson(json);
        let name = '';
        if (json.name != null) {
          name = json.name;
        } 
        else name = 'NN';
        const out = `
          <h3 class="label">
            <a href="https://fpb.saw-leipzig.de/${encodeURIComponent(json.identifier)}" target="_blank"> ${name} </a>
          </h3>
          ${info}
        `;
        container.innerHTML = out;
        console.log("ID", this._prefix ? `${this._prefix}-${json.identifier}` : json.identifier);
        resolve({
          id: this._prefix ? `${this._prefix}-${json.identifier}` : json.identifier,
          strings: [name]
        });
      })
      .catch(() => reject());
    });
  }

  infoPerson(json) {
    console.log("JSON_INFO", json)
    const professionOrOccupation = json.jobTitle ? json.jobTitle.map(p => p?.name?.find(n => n['@language'] === 'de')?.['@value']).filter(Boolean) : [];
    const birthDate = json.birthDate != null ? '*'.concat(json.birthDate) : '';
    const deathDate = json.deathDate != null ? '✝'.concat(json.deathDate) : '';
    return `<p>${birthDate} ${deathDate}</p>
      <p>${professionOrOccupation.join(' ')}</p>`;
  }
}
