---
title: Go Snippet
weight: 100
menu:
  notes:
    name: Snippet
    identifier: notes-go-snippet
    parent: notes-go
    weight: 10
---

{{< note title="ETCD TTL" >}}

```go
func main() {
	// 创建 etcd 客户端
	cli, err := clientv3.New(clientv3.Config{
		Endpoints:   []string{"localhost:2379"},
		DialTimeout: 5 * time.Second,
	})
	if err != nil {
		fmt.Println("Error connecting to etcd:", err)
		return
	}
	defer cli.Close()

	// 设置 TTL (单位为秒)
	ttl := int64(10) // 例如 10 秒
	resp, err := cli.Grant(context.TODO(), ttl)
	if err != nil {
		fmt.Println("Error creating lease:", err)
		return
	}

	// 使用 Lease ID 进行 Put 操作
	_, err = cli.Put(context.TODO(), "my-key", "my-value", clientv3.WithLease(resp.ID))
	if err != nil {
		fmt.Println("Error putting key with lease:", err)
		return
	}

	fmt.Println("Key with TTL successfully set.")
}
```

{{< /note >}}

{{< note title="gRPC UnaryInterceptor" >}}

```go
func unaryInterceptor(
  ctx context.Context,
  req any,
  info *googleGrpc.UnaryServerInfo,
  handler googleGrpc.UnaryHandler,
) (any, error) {
  // 打印被调用的方法名
  fmt.Println("Called method:", info.FullMethod)

  // 打印传入的请求参数
  fmt.Printf("Request: %+v\n", req)

  fmt.Printf("Meta: %+v\n", util.GetReqInfoFromCtx(ctx))
  // 调用实际的 handler
  response, err := handler(ctx, req)
  if err != nil {
    fmt.Println("err: ", err)
  }
  return response, err
}
```

{{< /note >}}

{{< note title="isRunningTest" >}}

```go
// isRunningTest 確認是否在跑測試
func isRunningTest() bool {
  return flag.Lookup("test.v") != nil
}
```

{{< /note >}}

{{< note title="GIN dto validator" >}}

```go
package validator

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"reflect"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
)

const (
	MB      = 1 << 20
	maxBody = 5 * MB
)

var srcCache sync.Map // reflect.Type -> srcInfo
type srcInfo struct{ form, uri, validate bool }

type Binder interface {
	Validate(*gin.Context) error
}

func infoOf(t reflect.Type) srcInfo {
	if v, ok := srcCache.Load(t); ok {
		return v.(srcInfo)
	}

	var s srcInfo
	seen := map[reflect.Type]bool{} // 在遞迴外層，所有層級共用

	var scan func(reflect.Type)
	scan = func(t reflect.Type) {
		for isWrapper(t.Kind()) {
			t = t.Elem()
		}
		if t.Kind() != reflect.Struct || seen[t] {
			return
		}
		seen[t] = true
		for f := range t.Fields() {
			if _, ok := f.Tag.Lookup("form"); ok {
				s.form = true
			}
			if _, ok := f.Tag.Lookup("uri"); ok {
				s.uri = true
			}
			if _, ok := f.Tag.Lookup("binding"); ok {
				s.validate = true
			}
			scan(f.Type)
		}
	}
	scan(t)

	srcCache.Store(t, s)
	return s
}

func isWrapper(k reflect.Kind) bool {
	switch k {
	case reflect.Pointer, reflect.Slice, reflect.Array, reflect.Map:
		return true
	}
	return false
}

func Bind[T any](c *gin.Context) (*T, error) {
	req := new(T)
	// 有 body 才解 JSON
	if c.Request.ContentLength != 0 && c.ContentType() == binding.MIMEJSON {
		body := http.MaxBytesReader(c.Writer, c.Request.Body, maxBody)
		if err := json.NewDecoder(body).Decode(req); err != nil && !errors.Is(err, io.EOF) {
			return nil, err
		}
	}
	info := infoOf(reflect.TypeFor[T]())
	// 有 query 才映射
	if info.form && c.Request.URL.RawQuery != "" {
		if err := binding.MapFormWithTag(req, c.Request.URL.Query(), "form"); err != nil {
			return nil, err
		}
	}
	// 有 path 參數才映射
	if info.uri && len(c.Params) > 0 {
		m := make(map[string][]string, len(c.Params))
		for _, p := range c.Params {
			m[p.Key] = []string{p.Value}
		}
		if err := binding.MapFormWithTag(req, m, "uri"); err != nil {
			return nil, err
		}
	}
	// 有 binding tag 才驗證
	if info.validate {
		if err := binding.Validator.ValidateStruct(req); err != nil {
			return nil, err
		}
	}
	// 有實作才呼叫
	if v, ok := any(req).(Binder); ok {
		if err := v.Validate(c); err != nil {
			return nil, err
		}
	}
	return req, nil
}

func MustBind[T any](c *gin.Context) (*T, bool) {
	req, err := Bind[T](c)
	if err != nil {
		c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return nil, false
	}
	return req, true
}

```

{{< /note >}}

{{< note title="gRPC debug" >}}

```shell
# connect state: TRANSIENT_FAILURE
GRPC_GO_LOG_SEVERITY_LEVEL=info GRPC_GO_LOG_VERBOSITY_LEVEL=2 ./bin/grpc-service
```
{{< /note >}}

{{< note title="go build 限制記憶體最大為 2GB，並限制最多使用 2 個 CPU 核心(Linux)" >}}

```shell
systemd-run --scope --user -p MemoryHigh=1800M -p MemoryMax=2G -p CPUQuota=200% \
	env GOMAXPROCS=2 GOMEMLIMIT=600MiB env CGO_ENABLED=0 go build -v -p 2 -o myapp main.go
```
{{< /note >}}

{{< note title="避免 Javascript 溢位" >}}

```go
// 如果是 input 前端需要用 string
// 如果是 output 會返回 string 給前端
type T struct {
    ID int64 `json:"id,string"`
}
```
{{< /note >}}

{{< note title="gorm" >}}

```go
// Package dao names SQL columns by model field pointers instead of strings,
// for gorm clauses and raw SQL fragments alike.
//
// Examples use these tables:
//
//	CREATE TABLE users (
//		id   BIGINT PRIMARY KEY AUTO_INCREMENT,
//		name VARCHAR(64)
//	);
//
//	CREATE TABLE orders (
//		id         BIGINT PRIMARY KEY AUTO_INCREMENT,
//		user_id    BIGINT,
//		amount     BIGINT,
//		status     TINYINT,
//		created_at BIGINT
//	);
//
//	type User struct {
//		Id   uint64
//		Name string
//	}
//
//	type Order struct {
//		Id        uint64
//		UserId    uint64
//		Amount    int64
//		Status    int8
//		CreatedAt int64
//	}
//
//	func (User) TableName() string  { return "users" }
//	func (Order) TableName() string { return "orders" }
//
// Unless shown otherwise, examples assume:
//
//	o := dao.New[Order](db)
//	m := o.M
//
// A join; each Col must be called on the Table the field belongs to:
//
//	o := dao.New[Order](db).As("o")
//	u := dao.New[User](db).As("u")
//	err := o.DB().
//		Select(o.Name(&o.M.Id), u.SelectAs(&u.M.Name, "user_name")).
//		Joins(u.LeftJoin(u.Col(&u.M.Id), o.Col(&o.M.UserId))).
//		Where(clause.Eq{Column: o.Col(&o.M.Status), Value: 1}).
//		Find(&list).Error
package dao

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"sync"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/schema"
)

// Table binds a model type to its table, an optional alias and a DB.
type Table[T schema.Tabler] struct {
	// M is the reference model of T, shared by every Table of T. Only take
	// field addresses from it (&t.M.UserId); never read, write or pass it to
	// db.Model, since gorm may write into it.
	M *T

	meta  *tableMeta
	alias string
	db    *gorm.DB
}

type tableMeta struct {
	table   string
	pks     []string // primary key columns in declaration order; several for a composite key
	columns map[fieldKey]string
}

// fieldKey includes the type because a struct and its first field share an
// address; only the type tells &m.Audit from &m.Audit.CreatedAt.
type fieldKey struct {
	addr uintptr
	typ  reflect.Type
}

type entry struct {
	model any
	meta  *tableMeta
}

// registry holds one reference model per type. Columns are resolved once by
// address; the qualifier comes from the Table receiver, so aliases of the same
// type (self-joins) share the model.
var registry sync.Map // reflect.Type -> *entry

// New binds T to db. It panics when T cannot be parsed by gorm or has an empty
// TableName: both depend only on the type, so the first run of the call site
// always hits it.
//
//	o := dao.New[Order](db)
//	m := o.M
//	row, err := o.FindOne(clause.Eq{Column: o.Col(&m.Id), Value: id})
func New[T schema.Tabler](db *gorm.DB) *Table[T] {
	typ := reflect.TypeFor[T]()
	v, ok := registry.Load(typ)
	if !ok {
		v, _ = registry.LoadOrStore(typ, register[T](db))
	}
	e := v.(*entry)
	return &Table[T]{M: e.model.(*T), meta: e.meta, db: db}
}

// register reuses gorm's own parser, so column tags, embedded structs (also
// via pointer), embeddedPrefix and `gorm:"-"` resolve exactly as gorm does.
func register[T schema.Tabler](db *gorm.DB) *entry {
	model := new(T)
	s, err := schema.Parse(model, &sync.Map{}, db.NamingStrategy)
	if err != nil {
		panic(fmt.Sprintf("dao: parse %T: %v", model, err))
	}
	if s.Table == "" {
		panic(fmt.Sprintf("dao: %T has an empty TableName", model))
	}

	meta := &tableMeta{table: s.Table, pks: s.PrimaryFieldDBNames, columns: make(map[fieldKey]string, len(s.Fields))}
	root := reflect.ValueOf(model).Elem()
	for _, f := range s.Fields {
		// gorm's own test for "this field is a column"; drops `gorm:"-"`
		// fields and relationships.
		if f.DBName == "" || f.DataType == "" {
			continue
		}
		fv := fieldValue(root, f.StructField.Index)
		meta.columns[fieldKey{fv.Addr().Pointer(), fv.Type()}] = f.DBName
	}
	return &entry{model: model, meta: meta}
}

// fieldValue follows a gorm field index. gorm encodes an embedded pointer as a
// negative index; it is allocated so the fields behind it get addresses.
func fieldValue(v reflect.Value, index []int) reflect.Value {
	for _, i := range index {
		if i >= 0 {
			v = v.Field(i)
			continue
		}
		v = v.Field(-i - 1)
		if v.IsNil() {
			v.Set(reflect.New(v.Type().Elem()))
		}
		v = v.Elem()
	}
	return v
}

// As returns a copy of t that names the table by alias in every column and in
// DB, InnerJoin and LeftJoin. t itself is unchanged.
//
//	o := dao.New[Order](db).As("o")
//	o.Col(&o.M.UserId) // `o`.`user_id`
//	o.DB()             // FROM `orders` AS o
func (t *Table[T]) As(alias string) *Table[T] {
	c := *t
	c.alias = alias
	return &c
}

// DB starts a query on this table with the bound DB, for anything the helpers
// do not cover (select, group, join, scan into a DTO).
//
//	var ids []uint64
//	err := o.DB().
//		Where(clause.Eq{Column: o.Col(&m.UserId), Value: userId}).
//		Pluck(o.Name(&m.Id), &ids).Error
func (t *Table[T]) DB() *gorm.DB { return t.On(t.db) }

// On starts a query on this table with another DB, e.g. a transaction.
//
//	err := db.Transaction(func(tx *gorm.DB) error {
//		return o.On(tx).
//			Where(clause.Eq{Column: o.Col(&m.Id), Value: id}).
//			Update(o.Col(&m.Status).Name, 2).Error
//	})
func (t *Table[T]) On(db *gorm.DB) *gorm.DB {
	if t.alias == "" {
		return db.Table(t.meta.table)
	}
	// gorm reads the alias back from "<table> AS <alias>" into Statement.Table,
	// which it uses to qualify its own conditions such as soft delete.
	return db.Table(t.quote(clause.Table{Name: t.meta.table}) + " AS " + t.alias)
}

// Lookup resolves a field pointer taken from t.M to its qualified column, or
// returns an error when the field is not a column of this table (ignored by
// gorm, taken from another table's M, or not a pointer).
//
//	col, err := o.Lookup(&m.UserId)
//	if err != nil {
//		return err
//	}
//	// col == clause.Column{Table: "orders", Name: "user_id"}
func (t *Table[T]) Lookup(field any) (clause.Column, error) {
	v := reflect.ValueOf(field)
	if v.Kind() != reflect.Pointer || v.IsNil() {
		return clause.Column{}, fmt.Errorf("dao: %s: field must be a non-nil pointer into M, got %T", t.meta.table, field)
	}
	name, ok := t.meta.columns[fieldKey{v.Pointer(), v.Type().Elem()}]
	if !ok {
		return clause.Column{}, fmt.Errorf("dao: %s: %T is not a column (ignored by gorm, or not taken from this table's M)", t.meta.table, field)
	}
	return clause.Column{Table: t.qualifier(), Name: name}, nil
}

// Col is Lookup for call sites inside a query chain. It panics on a pointer
// that is not a column: that is a programming error every execution hits,
// and an empty column name would otherwise reach the database.
//
//	o.DB().
//		Where(clause.Eq{Column: o.Col(&m.UserId), Value: userId}).
//		Order(clause.OrderByColumn{Column: o.Col(&m.CreatedAt), Desc: true})
func (t *Table[T]) Col(field any) clause.Column {
	c, err := t.Lookup(field)
	if err != nil {
		panic(err.Error())
	}
	return c
}

// Name returns the quoted qualified column for raw SQL: Select, Where, Group.
//
//	o.Name(&m.UserId) // `orders`.`user_id`
//	o.DB().
//		Select(o.Name(&m.UserId) + ", SUM(" + o.Name(&m.Amount) + ") AS total").
//		Group(o.Name(&m.UserId)).
//		Scan(&totals)
func (t *Table[T]) Name(field any) string { return t.quote(t.Col(field)) }

// SelectAs returns "<column> AS <as>" for Select; scanning into a struct with
// a different field name needs the output name.
//
//	u.SelectAs(&u.M.Name, "user_name") // `u`.`name` AS `user_name`
func (t *Table[T]) SelectAs(field any, as string) string {
	c := t.Col(field)
	c.Alias = as
	return t.quote(c)
}

// InnerJoin returns "JOIN <this table> ON left = right"; call it on the table
// being joined in.
//
//	o := dao.New[Order](db).As("o")
//	u := dao.New[User](db).As("u")
//	o.DB().Joins(u.InnerJoin(u.Col(&u.M.Id), o.Col(&o.M.UserId)))
//	// JOIN `users` AS `u` ON `u`.`id` = `o`.`user_id`
func (t *Table[T]) InnerJoin(left, right clause.Column) string {
	return t.join("JOIN", left, right)
}

// LeftJoin returns "LEFT JOIN <this table> ON left = right"; call it on the
// table being joined in.
//
//	o.DB().Joins(u.LeftJoin(u.Col(&u.M.Id), o.Col(&o.M.UserId)))
//	// LEFT JOIN `users` AS `u` ON `u`.`id` = `o`.`user_id`
func (t *Table[T]) LeftJoin(left, right clause.Column) string {
	return t.join("LEFT JOIN", left, right)
}

func (t *Table[T]) join(kind string, left, right clause.Column) string {
	src := t.quote(clause.Table{Name: t.meta.table})
	if t.alias != "" {
		src += " AS " + t.quote(clause.Table{Name: t.alias})
	}
	return kind + " " + src + " ON " + t.quote(left) + " = " + t.quote(right)
}

func (t *Table[T]) qualifier() string {
	if t.alias != "" {
		return t.alias
	}
	return t.meta.table
}

// quote uses the bound dialector so raw fragments quote like gorm's own SQL,
// keeping reserved-word columns such as `order` valid.
func (t *Table[T]) quote(v any) string { return t.db.Statement.Quote(v) }

// Read helpers mirroring GenericsRepo (FindOne, FindOneLast, Find, FindAll,
// Count, CountAll). Conditions are gorm clause expressions, ANDed:
//
//	row, err := o.FindOne(clause.Eq{Column: o.Col(&m.Id), Value: id})
//
// Paging goes through FindPage or Paginate. Anything else beyond conditions
// (select, order, transaction) goes through DB() or On(tx), which these
// helpers do not try to replace.

// FindOne returns the first row by primary key; gorm.ErrRecordNotFound when
// none matches.
//
//	row, err := o.FindOne(
//		clause.Eq{Column: o.Col(&m.UserId), Value: userId},
//		clause.Eq{Column: o.Col(&m.Status), Value: 1},
//	)
//	if errors.Is(err, gorm.ErrRecordNotFound) {
//		// no match
//	}
func (t *Table[T]) FindOne(conds ...clause.Expression) (*T, error) {
	var row T
	if err := t.where(conds).First(&row).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

// FindOneLast returns the last row by primary key; gorm.ErrRecordNotFound
// when none matches.
//
//	latest, err := o.FindOneLast(clause.Eq{Column: o.Col(&m.UserId), Value: userId})
func (t *Table[T]) FindOneLast(conds ...clause.Expression) (*T, error) {
	var row T
	if err := t.where(conds).Last(&row).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

// Find returns every matching row; no match is an empty slice, not an error.
//
//	rows, err := o.Find(
//		clause.Eq{Column: o.Col(&m.UserId), Value: userId},
//		clause.IN{Column: o.Col(&m.Status), Values: []any{1, 2}},
//		clause.Gte{Column: o.Col(&m.CreatedAt), Value: since},
//	)
func (t *Table[T]) Find(conds ...clause.Expression) ([]*T, error) {
	var rows []*T
	if err := t.where(conds).Find(&rows).Error; err != nil {
		return nil, err
	}
	return rows, nil
}

// FindAll returns every row of the table.
//
//	users, err := dao.New[User](db).FindAll()
func (t *Table[T]) FindAll() ([]*T, error) { return t.Find() }

// Count returns the number of matching rows.
//
//	n, err := o.Count(
//		clause.Eq{Column: o.Col(&m.UserId), Value: userId},
//		clause.Expr{SQL: "? BETWEEN ? AND ?", Vars: []any{o.Col(&m.CreatedAt), start, end}},
//	)
func (t *Table[T]) Count(conds ...clause.Expression) (int64, error) {
	var n int64
	if err := t.where(conds).Count(&n).Error; err != nil {
		return 0, err
	}
	return n, nil
}

// CountAll returns the number of rows in the table.
//
//	n, err := o.CountAll()
func (t *Table[T]) CountAll() (int64, error) { return t.Count() }

func (t *Table[T]) where(conds []clause.Expression) *gorm.DB {
	db := t.DB()
	for _, c := range conds {
		db = db.Where(c)
	}
	return db
}

// Write helpers mirroring GenericsRepo (InsertOne, InsertMany,
// InsertInBatches, Update, Delete):
//
//	o := dao.New[Order](db)
//	m := o.M
//	n, err := o.Update(
//		clause.Set{o.Assign(&m.Status, 2), o.Assign(&m.Amount, amount)},
//		clause.Eq{Column: o.Col(&m.Id), Value: id},
//	)
//
// Update and Delete without conditions fail with gorm.ErrMissingWhereClause
// (gorm's global-update guard), so a forgotten filter cannot touch the whole
// table. Transactions go through On(tx).

// errAliasedWrite: MySQL before 8.0.16 rejects an alias in single-table
// DELETE, and conditions built on an alias would not match an unaliased
// statement, so writes require the plain table.
var errAliasedWrite = errors.New("dao: write helpers need a Table without As alias")

// InsertOne inserts row and fills its auto-increment primary key.
//
//	row := &Order{UserId: userId, Amount: 1999}
//	if err := o.InsertOne(row); err != nil {
//		return err
//	}
//	// row.Id is set
func (t *Table[T]) InsertOne(row *T) error {
	return t.plain().Create(row).Error
}

// InsertMany inserts rows in one statement.
//
//	err := o.InsertMany([]*Order{{UserId: 1, Amount: 500}, {UserId: 2, Amount: 800}})
func (t *Table[T]) InsertMany(rows []*T) error {
	return t.plain().Create(rows).Error
}

// InsertInBatches inserts rows batchSize at a time (default 500, as in
// GenericsRepo) to stay under the server's packet and placeholder limits.
//
//	err := o.InsertInBatches(orders)      // 500 per statement
//	err := o.InsertInBatches(orders, 200) // 200 per statement
func (t *Table[T]) InsertInBatches(rows []*T, batchSize ...int) error {
	size := 500
	if len(batchSize) > 0 {
		size = batchSize[0]
	}
	return t.plain().CreateInBatches(rows, size).Error
}

// Assign pairs a field of M with a value for Update. The value may also be a
// gorm expression.
//
//	clause.Set{
//		o.Assign(&m.Status, 2),
//		o.Assign(&m.Amount, gorm.Expr("? + ?", o.Col(&m.Amount), 100)),
//	}
func (t *Table[T]) Assign(field any, value any) clause.Assignment {
	return clause.Assignment{Column: t.Col(field), Value: value}
}

// Update sets the assigned columns on matching rows and returns how many
// changed. Auto-update time fields (updated_at) are set too, as gorm does.
// Without conditions it fails with gorm.ErrMissingWhereClause.
//
//	n, err := o.Update(
//		clause.Set{o.Assign(&m.Status, 0)},
//		clause.Eq{Column: o.Col(&m.Id), Value: id},
//	)
func (t *Table[T]) Update(set clause.Set, conds ...clause.Expression) (int64, error) {
	if len(set) == 0 {
		return 0, fmt.Errorf("dao: %s: Update needs at least one assignment", t.meta.table)
	}
	db, err := t.writeWhere(conds)
	if err != nil {
		return 0, err
	}
	// gorm turns a map into assignments with schema awareness (auto-update
	// time, field lookup); clause.Set alone would skip that.
	values := make(map[string]any, len(set))
	for _, a := range set {
		values[a.Column.Name] = a.Value
	}
	res := db.Updates(values)
	return res.RowsAffected, res.Error
}

// UpdateModel sets row's non-zero fields on matching rows, as gorm's
// Updates(struct) does, and returns how many changed. Zero values (0, "",
// false) are skipped; use Update to set them. Without conditions it fails with
// gorm.ErrMissingWhereClause.
//
//	n, err := o.UpdateModel(
//		&Order{Status: 2, Amount: amount},
//		clause.Eq{Column: o.Col(&m.Id), Value: id},
//	)
func (t *Table[T]) UpdateModel(row *T, conds ...clause.Expression) (int64, error) {
	db, err := t.writeWhere(conds)
	if err != nil {
		return 0, err
	}
	res := db.Updates(row)
	return res.RowsAffected, res.Error
}

// Delete removes matching rows (a soft delete when T has gorm.DeletedAt) and
// returns how many were affected. Without conditions it fails with
// gorm.ErrMissingWhereClause.
//
//	n, err := o.Delete(clause.Eq{Column: o.Col(&m.Id), Value: id})
func (t *Table[T]) Delete(conds ...clause.Expression) (int64, error) {
	db, err := t.writeWhere(conds)
	if err != nil {
		return 0, err
	}
	res := db.Delete(new(T))
	return res.RowsAffected, res.Error
}

// plain is the unaliased table; INSERT has no conditions an alias could serve.
func (t *Table[T]) plain() *gorm.DB {
	return t.db.Table(t.meta.table)
}

func (t *Table[T]) writeWhere(conds []clause.Expression) (*gorm.DB, error) {
	if t.alias != "" {
		return nil, errAliasedWrite
	}
	// A fresh T as Model gives gorm the schema (auto-update time, soft delete)
	// without touching the shared M.
	db := t.plain().Model(new(T))
	for _, c := range conds {
		db = db.Where(c)
	}
	return db, nil
}

// DefaultPageSize applies when a Pager asks for no size.
const DefaultPageSize = 50

// Pager is all paging needs from a caller's page type, so any request or
// response struct with these two methods can be paged directly.
type Pager interface {
	// Paging returns the requested page (1-based) and size; a value below 1
	// means page 1 or DefaultPageSize.
	Paging() (page, size int)
	// SetPaging receives the page actually served (clamped to the last one),
	// the size used, and the totals.
	SetPaging(page, size int, total int64, pages int)
}

// Page is a ready-made Pager.
type Page struct {
	CurrentPage int   `json:"current_page"`
	PageSize    int   `json:"page_size"`
	TotalRecord int64 `json:"total_record"`
	TotalPage   int   `json:"total_page"`
}

// Paging implements Pager with the requested CurrentPage and PageSize.
//
//	page := dao.Page{CurrentPage: req.Page, PageSize: req.Size}
//	rows, err := o.FindPage(&page, nil)
func (p *Page) Paging() (int, int) { return p.CurrentPage, p.PageSize }

// SetPaging implements Pager; after FindPage or Paginate succeeds, p holds
// the page served and the totals, ready to return in a response.
//
//	rows, err := o.FindPage(&page, nil)
//	// page.CurrentPage (clamped), page.PageSize, page.TotalRecord, page.TotalPage
func (p *Page) SetPaging(page, size int, total int64, pages int) {
	p.CurrentPage, p.PageSize, p.TotalRecord, p.TotalPage = page, size, total, pages
}

// FindPage returns one page of matching rows and fills p. With no order it
// sorts by T's primary key (every column of a composite key), since
// LIMIT/OFFSET without a stable order repeats or skips rows across pages.
//
//	rows, err := o.FindPage(&page,
//		[]clause.OrderByColumn{{Column: o.Col(&m.CreatedAt), Desc: true}},
//		clause.Eq{Column: o.Col(&m.UserId), Value: userId},
//	)
func (t *Table[T]) FindPage(p Pager, order []clause.OrderByColumn, conds ...clause.Expression) ([]*T, error) {
	if len(order) == 0 {
		for _, pk := range t.meta.pks {
			order = append(order, clause.OrderByColumn{Column: clause.Column{Table: t.qualifier(), Name: pk}})
		}
	}
	return Paginate[T](t.where(conds), p, order...)
}

// Paginate pages any query and fills p:
//
//	rows, err := dao.Paginate[Order](
//		o.DB().Where(clause.Gt{Column: o.Col(&m.Amount), Value: 1000}),
//		&page,
//		clause.OrderByColumn{Column: o.Col(&m.Id)},
//	)
//
// It counts first (gorm drops ORDER BY from the count and handles GROUP BY),
// clamps the page to the last one, and skips the row query when nothing matches.
// An order is required: without one MySQL may return pages that overlap. p is filled only on success.
func Paginate[R any](q *gorm.DB, p Pager, order ...clause.OrderByColumn) ([]*R, error) {
	if p == nil {
		return nil, errors.New("dao: Paginate needs a Pager")
	}
	if len(order) == 0 {
		return nil, errors.New("dao: Paginate needs an order, or pages may overlap")
	}
	page, size := p.Paging()
	page = max(page, 1)
	if size < 1 {
		size = DefaultPageSize
	}

	// A session makes q reusable: the count and the page query each start
	// from the same conditions instead of the count's leftovers.
	q = q.Session(&gorm.Session{})
	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, err
	}
	pages := int((total + int64(size) - 1) / int64(size))
	if pages > 0 && page > pages {
		page = pages
	}

	rows := []*R{}
	if total > 0 {
		for _, o := range order {
			q = q.Order(o)
		}
		if err := q.Offset((page - 1) * size).Limit(size).Find(&rows).Error; err != nil {
			return nil, err
		}
	}
	p.SetPaging(page, size, total, pages)
	return rows, nil
}

// CursorPager is what cursor (keyset) paging needs from a caller's type.
// Unlike Pager it never counts or skips rows: each page continues after the
// last row of the previous one, so deep pages cost the same as the first and
// rows inserted meanwhile do not shift the pages.
type CursorPager interface {
	// Cursor returns the cursor to continue after ("" for the first page) and
	// the page size; a size below 1 means DefaultPageSize.
	Cursor() (after string, size int)
	// SetCursor receives the cursor of the next page, "" when this page is
	// the last.
	SetCursor(next string)
}

// CursorPage is a ready-made CursorPager.
type CursorPage struct {
	After string `json:"after"`
	Size  int    `json:"size"`
	Next  string `json:"next"`
}

// Cursor implements CursorPager with the requested After and Size.
//
//	page := dao.CursorPage{After: req.Cursor, Size: 20}
//	rows, err := o.FindAfter(&page, nil)
func (p *CursorPage) Cursor() (string, int) { return p.After, p.Size }

// SetCursor implements CursorPager; after FindAfter succeeds, p.Next holds
// the cursor for the next request, "" on the last page.
//
//	rows, err := o.FindAfter(&page, nil)
//	// return rows and page.Next; the client sends it back as After
func (p *CursorPage) SetCursor(next string) { p.Next = next }

// FindAfter returns the page of matching rows after p's cursor and sets the
// next cursor. With no order it sorts by the primary key; primary key columns
// missing from order are appended, so the order is unique and no row repeats
// or vanishes between pages. Order columns must be NOT NULL.
//
// A cursor only fits the order it was made with; reusing it with another
// order is an error.
//
//	page := dao.CursorPage{After: req.Cursor, Size: 20}
//	rows, err := o.FindAfter(&page,
//		[]clause.OrderByColumn{{Column: o.Col(&m.CreatedAt), Desc: true}},
//		clause.Eq{Column: o.Col(&m.UserId), Value: userId},
//	)
//	// ORDER BY created_at DESC, id DESC; page.Next continues from the last row
func (t *Table[T]) FindAfter(p CursorPager, order []clause.OrderByColumn, conds ...clause.Expression) ([]*T, error) {
	return PaginateAfter[T](t.where(conds), p, t.keysetOrder(order)...)
}

// dtoSchemas caches the parsed schema of each row type PaginateAfter scans
// into, so a request does not re-parse it.
var dtoSchemas sync.Map

// PaginateAfter cursor-pages any query, e.g. a join scanned into a DTO, and
// sets p's next cursor. order must be unique (end it with a primary key) and
// NOT NULL. Each order column must match a field of R by column name; when
// the select renames it, set Column.Alias to the output name:
//
//	type OrderRow struct {
//		Id       uint64
//		Amount   int64
//		UserName string
//	}
//
//	o, u := dao.New[Order](db).As("o"), dao.New[User](db).As("u")
//	userName := u.Col(&u.M.Name)
//	userName.Alias = "user_name" // OrderRow.UserName
//	rows, err := dao.PaginateAfter[OrderRow](
//		o.DB().
//			Select(o.Name(&o.M.Id), o.Name(&o.M.Amount), u.SelectAs(&u.M.Name, "user_name")).
//			Joins(u.InnerJoin(u.Col(&u.M.Id), o.Col(&o.M.UserId))),
//		&page,
//		clause.OrderByColumn{Column: userName},
//		clause.OrderByColumn{Column: o.Col(&o.M.Id)},
//	)
//	// ORDER BY `u`.`name`, `o`.`id`
func PaginateAfter[R any](q *gorm.DB, p CursorPager, order ...clause.OrderByColumn) ([]*R, error) {
	if p == nil {
		return nil, errors.New("dao: PaginateAfter needs a CursorPager")
	}
	if len(order) == 0 {
		return nil, errors.New("dao: PaginateAfter needs an order ending in a unique key")
	}
	after, size := p.Cursor()
	if size < 1 {
		size = DefaultPageSize
	}
	s, err := schema.Parse(new(R), &dtoSchemas, q.NamingStrategy)
	if err != nil {
		return nil, fmt.Errorf("dao: parse %T: %w", *new(R), err)
	}
	keys := make([]string, len(order))
	fields := make([]*schema.Field, len(order))
	sqlOrder := make([]clause.OrderByColumn, len(order))
	for i, o := range order {
		keys[i] = o.Column.Name
		if o.Column.Alias != "" {
			keys[i] = o.Column.Alias
		}
		if fields[i] = s.LookUpField(keys[i]); fields[i] == nil {
			return nil, fmt.Errorf("dao: %T has no field for order column %q", *new(R), keys[i])
		}
		sqlOrder[i] = o
		sqlOrder[i].Column.Alias = ""
	}

	db := q
	if after != "" {
		vals, err := decodeCursor(after, keys, fields)
		if err != nil {
			return nil, err
		}
		db = db.Where(keysetAfter(sqlOrder, vals))
	}
	for _, o := range sqlOrder {
		db = db.Order(o)
	}
	rows := []*R{}
	if err := db.Limit(size + 1).Find(&rows).Error; err != nil {
		return nil, err
	}

	next := ""
	if len(rows) > size {
		rows = rows[:size]
		if next, err = encodeCursor(keys, fields, rows[size-1]); err != nil {
			return nil, err
		}
	}
	p.SetCursor(next)
	return rows, nil
}

func (t *Table[T]) keysetOrder(order []clause.OrderByColumn) []clause.OrderByColumn {
	out := append([]clause.OrderByColumn(nil), order...)
	desc := len(out) > 0 && out[len(out)-1].Desc
	for _, pk := range t.meta.pks {
		found := false
		for _, o := range out {
			found = found || o.Column.Name == pk
		}
		if !found {
			out = append(out, clause.OrderByColumn{Column: clause.Column{Table: t.qualifier(), Name: pk}, Desc: desc})
		}
	}
	return out
}

// keysetAfter is "(c1 > v1) OR (c1 = v1 AND c2 > v2) OR ...", with < for
// descending columns. The expanded form allows mixed directions, which a
// row comparison (c1, c2) > (v1, v2) cannot express.
func keysetAfter(order []clause.OrderByColumn, vals []any) clause.Expression {
	ors := make([]clause.Expression, len(order))
	for i, o := range order {
		and := make([]clause.Expression, 0, i+1)
		for j := 0; j < i; j++ {
			and = append(and, clause.Eq{Column: order[j].Column, Value: vals[j]})
		}
		if o.Desc {
			and = append(and, clause.Lt{Column: o.Column, Value: vals[i]})
		} else {
			and = append(and, clause.Gt{Column: o.Column, Value: vals[i]})
		}
		ors[i] = clause.And(and...)
	}
	return clause.Or(ors...)
}

type cursorData struct {
	Cols []string          `json:"c"`
	Vals []json.RawMessage `json:"v"`
}

func encodeCursor(keys []string, fields []*schema.Field, row any) (string, error) {
	rv := reflect.ValueOf(row).Elem()
	d := cursorData{Cols: keys, Vals: make([]json.RawMessage, len(keys))}
	for i, f := range fields {
		v, _ := f.ValueOf(context.Background(), rv)
		raw, err := json.Marshal(v)
		if err != nil {
			return "", fmt.Errorf("dao: encode cursor column %s: %w", f.DBName, err)
		}
		d.Vals[i] = raw
	}
	b, err := json.Marshal(d)
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// decodeCursor restores each value as its field's Go type, so int64 beyond
// 2^53 and time.Time survive the JSON round trip.
func decodeCursor(s string, keys []string, fields []*schema.Field) ([]any, error) {
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return nil, fmt.Errorf("dao: invalid cursor: %w", err)
	}
	var d cursorData
	if err := json.Unmarshal(b, &d); err != nil {
		return nil, fmt.Errorf("dao: invalid cursor: %w", err)
	}
	if len(d.Cols) != len(keys) || len(d.Vals) != len(keys) {
		return nil, errors.New("dao: cursor does not match this order")
	}
	vals := make([]any, len(keys))
	for i, f := range fields {
		if d.Cols[i] != keys[i] {
			return nil, errors.New("dao: cursor does not match this order")
		}
		v := reflect.New(f.FieldType)
		if err := json.Unmarshal(d.Vals[i], v.Interface()); err != nil {
			return nil, fmt.Errorf("dao: invalid cursor value for %s: %w", f.DBName, err)
		}
		vals[i] = v.Elem().Interface()
	}
	return vals, nil
}
```

{{< /note >}}
