import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Exposure, Workload } from './models';

/** Thin typed wrapper over reporting-service (contract §5). */
@Injectable({ providedIn: 'root' })
export class ReportingApi {
  private readonly http = inject(HttpClient);

  exposure(): Observable<Exposure> {
    return this.http.get<Exposure>('/api/v1/dashboard/exposure');
  }

  workload(): Observable<Workload> {
    return this.http.get<Workload>('/api/v1/dashboard/workload');
  }
}
