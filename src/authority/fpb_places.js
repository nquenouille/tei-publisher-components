/* eslint-disable class-methods-use-this */
import { Registry } from './registry.js';

function _details(item) {
    let gnd = item.gnd ? item.gnd : '';
    let lat = item.latitude ? item.latitude.toString() : '';
    let lng = item.longitude ? item.longitude.toString() : '';
    if (item.latitude && lat.startsWith('-')) {
        lat = 'S '.concat(lat.split('-')[1]);
    } else {
        lat = 'N '.concat(lat);
    }
    if (item.longitude && lng.startsWith('-')) {
        lng = 'W '.concat(lng.split('-')[1]);
    } else {
        lng = 'E '.concat(lng);
    }
    if (item.gnd && item.gnd != null) {
        gnd = 'GND: '.concat(item.gnd);
      }
      else gnd = ' (no GND)';
    return `${lat.concat(', ', lng, ' ', gnd)}`;
  }

/**
 * Uses https://fpb.saw-leipzig.de/api to query FPB
 */
export class FPB_Places extends Registry {
  
  query(key) {
    const results = [];
    return new Promise((resolve) => {
        fetch(`https://fpb.saw-leipzig.de/api/places/search/?q=${key}`)
        .then((response) => {
          if (response.ok) {
            return response.json();
          }
          return Promise.reject();
        })
        .then((json) => {
            console.log("QUERYJSON", json);
            json.places.forEach((item) => {    
            const result = {
                register: this._register,
                id: (this._prefix ? `${this._prefix}-${item.pid}` : item.pid),
                label: item.name.de,
                link: `https://fpb.saw-leipzig.de/${encodeURIComponent(item.pid)}/json-ld/`,
                details: _details(item),
                strings: [item.name.de],
                provider: 'FPB_Places'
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
    console.log("ID", id);
    return fetch(`https://fpb.saw-leipzig.de/${encodeURIComponent(id)}/json-ld/`)
      .then((response) => {
        if (response.ok) {
          return response.json();
        }
        return Promise.reject();
      })
      .then((json) => {
        const output = Object.assign({}, json);
        const placeName = json.name.find(n => n['@language'] === 'de')?.['@value'];
        output.name = placeName;
        output.link = json.identifier;
        if (json.latitude) {
          output.lat = json.latitude.toString();
        }
        if (json.longitude) {
          output.lng = json.longitude.toString();
        }
        if (json.geonames) {
          output.geonames = json.geonames.toString();
        }
       if (json.sameAs) {
          const sameAs = Array.isArray(json.sameAs) ? json.sameAs : [json.sameAs];
          const gnd = sameAs.find(url => typeof url === 'string' && url.includes('d-nb.info/gnd/'));
          if (gnd) {
              output.gnd = gnd;
          }
      }
        console.log('PLACE OUTPUT', output);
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
        let info = this.infoPlace(json);
        const out = `
          <h3 class="label">
            <a href="https://fpb.saw-leipzig.de/${encodeURIComponent(json.identifier)}" target="_blank"> ${json.name} </a>
          </h3>
          ${info}
        `;
        container.innerHTML = out;
        resolve({
          id: this._prefix ? `${this._prefix}-${json.identifier}` : json.identifier,
          strings: [json.name]
        });
      })
      .catch(() => reject());
    });
  }

  infoPlace(json) {
    console.log("JSONINFO", json);
    let lat = json.latitude ? json.latitude.toString() : '';
    let lng = json.longitude ? json.longitude.toString() : '';
    if (lat.startsWith('-')) {
        lat = 'S '.concat(lat.split('-')[1]);
    } else {
        lat = 'N '.concat(lat);
    }
    if (lng.startsWith('-')) {
        lng = 'W '.concat(lng.split('-')[1]);
    } else {
        lng = 'E '.concat(lng);
    }
    return `<p>(${lat}, ${lng})</p>`;
  }
}
